/**
 * Direct OpenStreetMap providers, used when the LiveRoute backend is not configured:
 *  - Routing: OSRM public server (driving profile)
 *  - Geocoding / place search: Photon (komoot)
 * These are real services returning real road geometry — never synthesised lines.
 */
import { fetchJson } from '@/services/api/client';
import { config } from '@/services/config';
import { haversine } from '@/services/maps/geo';
import type { LatLng, Maneuver, PlaceResult, RouteResult, RouteStep } from '@/types';

interface OsrmStep {
  distance: number;
  name: string;
  maneuver: { type: string; modifier?: string; location: [number, number] };
}
interface OsrmResponse {
  code: string;
  message?: string;
  routes: { distance: number; duration: number; geometry: { coordinates: [number, number][] }; legs: { steps: OsrmStep[] }[] }[];
}

function toManeuver(type: string, modifier?: string): Maneuver {
  if (type === 'arrive') return 'arrive';
  if (modifier?.includes('uturn')) return 'uturn';
  if (modifier?.includes('left')) return 'left';
  if (modifier?.includes('right')) return 'right';
  if (modifier === 'straight' || type === 'continue' || type === 'new name' || type === 'depart') return 'straight';
  return 'other';
}

function osrmInstruction(s: OsrmStep): string {
  const road = s.name ? ` onto ${s.name}` : '';
  const mod = s.maneuver.modifier ?? '';
  switch (s.maneuver.type) {
    case 'depart':
      return s.name ? `Head out on ${s.name}` : 'Start riding';
    case 'arrive':
      return 'Arrive at the drop area';
    case 'roundabout':
    case 'rotary':
      return `Take the roundabout${road}`;
    case 'fork':
      return `Keep ${mod.includes('left') ? 'left' : 'right'} at the fork${road}`;
    case 'end of road':
      return `At the end of the road, turn ${mod.includes('left') ? 'left' : 'right'}${road}`;
    case 'continue':
    case 'new name':
      return s.name ? `Continue on ${s.name}` : 'Continue straight';
    default:
      if (mod.includes('uturn')) return 'Make a U-turn';
      if (mod.includes('left') || mod.includes('right')) {
        const sharp = mod.startsWith('sharp') ? 'sharp ' : mod.startsWith('slight') ? 'slight ' : '';
        return `Turn ${sharp}${mod.includes('left') ? 'left' : 'right'}${road}`;
      }
      return s.name ? `Continue on ${s.name}` : 'Continue';
  }
}

export async function osmRoute(from: LatLng, to: LatLng): Promise<RouteResult> {
  const url = `${config.osm.routingUrl}/route/v1/driving/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson&steps=true`;
  const r = await fetchJson<OsrmResponse>(url, {}, 15000);
  if (r.code !== 'Ok' || !r.routes?.length) throw new Error(r.message ?? 'No route found between these points.');
  const route = r.routes[0];
  const steps: RouteStep[] = route.legs.flatMap((l) =>
    l.steps.map((s) => ({
      instruction: osrmInstruction(s),
      distanceMeters: s.distance,
      maneuver: toManeuver(s.maneuver.type, s.maneuver.modifier),
      location: { latitude: s.maneuver.location[1], longitude: s.maneuver.location[0] },
    })),
  );
  return {
    coordinates: route.geometry.coordinates.map(([lng, lat]) => ({ latitude: lat, longitude: lng })),
    distanceMeters: route.distance,
    durationSeconds: route.duration,
    steps,
    source: 'osm',
    provider: 'OpenStreetMap · OSRM',
  };
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_id?: number;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    locality?: string;
    city?: string;
    state?: string;
    postcode?: string;
    type?: string;
  };
}

function photonToPlace(f: PhotonFeature, near?: LatLng): PlaceResult {
  const p = f.properties;
  const coordinate = { latitude: f.geometry.coordinates[1], longitude: f.geometry.coordinates[0] };
  const name = p.name ?? ([p.housenumber, p.street].filter(Boolean).join(' ') || p.locality || p.district || 'Unnamed place');
  const address = [p.street && p.name ? p.street : null, p.locality ?? p.district, p.city, p.state].filter(Boolean).join(', ');
  return {
    id: `osm-${p.osm_id ?? `${coordinate.latitude},${coordinate.longitude}`}`,
    name,
    address,
    coordinate,
    distanceMeters: near ? haversine(near, coordinate) : undefined,
    source: 'osm',
  };
}

export async function osmSearch(query: string, near?: LatLng, limit = 6): Promise<PlaceResult[]> {
  const bias = near ? `&lat=${near.latitude}&lon=${near.longitude}&location_bias_scale=0.6&zoom=15` : '';
  const url = `${config.osm.geocodeUrl}/api/?q=${encodeURIComponent(query)}&limit=${limit}&lang=en${bias}`;
  const r = await fetchJson<{ features: PhotonFeature[] }>(url, {}, 12000);
  return (r.features ?? []).map((f) => photonToPlace(f, near));
}

export async function osmReverse(c: LatLng): Promise<PlaceResult | null> {
  const url = `${config.osm.geocodeUrl}/reverse?lat=${c.latitude}&lon=${c.longitude}&lang=en`;
  const r = await fetchJson<{ features: PhotonFeature[] }>(url, {}, 12000);
  return r.features?.[0] ? photonToPlace(r.features[0], c) : null;
}
