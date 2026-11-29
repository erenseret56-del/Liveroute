/**
 * Maps: Google Maps Platform (Routes API two-wheeler routing, Places API (New) text
 * search, Geocoding API with Address Descriptors for India). Falls back to
 * OpenStreetMap (OSRM + Photon) when no Google key is configured.
 */
import { env } from '../config/env.js';
import { upstream } from '../middleware/errors.js';

export interface LatLng {
  latitude: number;
  longitude: number;
}
type Maneuver = 'left' | 'right' | 'straight' | 'uturn' | 'arrive' | 'other';
export interface RouteResult {
  coordinates: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
  steps: { instruction: string; distanceMeters: number; maneuver: Maneuver; location: LatLng }[];
  source: 'google' | 'osm';
  provider: string;
}
export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  coordinate: LatLng;
  distanceMeters?: number;
  source: 'google' | 'osm';
}

function haversine(a: LatLng, b: LatLng) {
  const R = 6371000;
  const r = (d: number) => (d * Math.PI) / 180;
  const s = Math.sin(r(b.latitude - a.latitude) / 2) ** 2 + Math.cos(r(a.latitude)) * Math.cos(r(b.latitude)) * Math.sin(r(b.longitude - a.longitude) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function decodePolyline(encoded: string): LatLng[] {
  const pts: LatLng[] = [];
  let i = 0, lat = 0, lng = 0;
  while (i < encoded.length) {
    for (const which of [0, 1]) {
      let b, shift = 0, result = 0;
      do {
        b = encoded.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += delta;
      else lng += delta;
    }
    pts.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return pts;
}

function googleManeuver(m?: string): Maneuver {
  if (!m) return 'other';
  if (m.includes('UTURN')) return 'uturn';
  if (m.includes('LEFT')) return 'left';
  if (m.includes('RIGHT')) return 'right';
  if (m === 'STRAIGHT' || m === 'DEPART' || m === 'NAME_CHANGE') return 'straight';
  return 'other';
}

export async function route(from: LatLng, to: LatLng): Promise<RouteResult> {
  if (env.google.mapsKey) {
    const res = await upstream(
      'https://routes.googleapis.com/directions/v2:computeRoutes',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': env.google.mapsKey,
          'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.steps.distanceMeters,routes.legs.steps.navigationInstruction,routes.legs.steps.startLocation',
        },
        body: JSON.stringify({
          origin: { location: { latLng: from } },
          destination: { location: { latLng: to } },
          travelMode: 'TWO_WHEELER',
          routingPreference: 'TRAFFIC_AWARE',
          languageCode: 'en-IN',
          units: 'METRIC',
        }),
      },
      'Google Routes',
    );
    const body = (await res.json()) as {
      routes?: {
        distanceMeters: number;
        duration: string;
        polyline: { encodedPolyline: string };
        legs: { steps: { distanceMeters?: number; navigationInstruction?: { maneuver?: string; instructions?: string }; startLocation: { latLng: LatLng } }[] }[];
      }[];
    };
    const r = body.routes?.[0];
    if (!r) throw new Error('No route found.');
    const steps = r.legs.flatMap((l) =>
      l.steps.map((s) => ({
        instruction: s.navigationInstruction?.instructions?.replace(/\n/g, ' ') ?? 'Continue',
        distanceMeters: s.distanceMeters ?? 0,
        maneuver: googleManeuver(s.navigationInstruction?.maneuver),
        location: s.startLocation.latLng,
      })),
    );
    steps.push({ instruction: 'Arrive at the drop area', distanceMeters: 0, maneuver: 'arrive', location: to });
    return {
      coordinates: decodePolyline(r.polyline.encodedPolyline),
      distanceMeters: r.distanceMeters,
      durationSeconds: parseInt(r.duration, 10) || 0,
      steps,
      source: 'google',
      provider: 'Google Routes API · two-wheeler',
    };
  }
  return osmRoute(from, to);
}

async function osmRoute(from: LatLng, to: LatLng): Promise<RouteResult> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson&steps=true`;
  const res = await upstream(url, { headers: { 'User-Agent': 'LiveRoute-prototype' } }, 'OSRM');
  const body = (await res.json()) as {
    code: string;
    routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] }; legs: { steps: { distance: number; name: string; maneuver: { type: string; modifier?: string; location: [number, number] } }[] }[] }[];
  };
  const r = body.routes?.[0];
  if (body.code !== 'Ok' || !r) throw new Error('No route found.');
  return {
    coordinates: r.geometry.coordinates.map(([lng, lat]) => ({ latitude: lat, longitude: lng })),
    distanceMeters: r.distance,
    durationSeconds: r.duration,
    steps: r.legs.flatMap((l) =>
      l.steps.map((s) => {
        const mod = s.maneuver.modifier ?? '';
        const maneuver: Maneuver = s.maneuver.type === 'arrive' ? 'arrive' : mod.includes('uturn') ? 'uturn' : mod.includes('left') ? 'left' : mod.includes('right') ? 'right' : 'straight';
        const road = s.name ? ` onto ${s.name}` : '';
        const instruction = s.maneuver.type === 'arrive' ? 'Arrive at the drop area' : maneuver === 'left' || maneuver === 'right' ? `Turn ${maneuver}${road}` : s.name ? `Continue on ${s.name}` : 'Continue straight';
        return { instruction, distanceMeters: s.distance, maneuver, location: { latitude: s.maneuver.location[1], longitude: s.maneuver.location[0] } };
      }),
    ),
    source: 'osm',
    provider: 'OpenStreetMap · OSRM',
  };
}

export async function searchPlaces(query: string, near?: LatLng): Promise<PlaceResult[]> {
  if (env.google.mapsKey) {
    const res = await upstream(
      'https://places.googleapis.com/v1/places:searchText',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': env.google.mapsKey,
          'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location',
        },
        body: JSON.stringify({
          textQuery: query,
          regionCode: 'IN',
          maxResultCount: 6,
          ...(near ? { locationBias: { circle: { center: near, radius: 3000 } } } : {}),
        }),
      },
      'Google Places',
    );
    const body = (await res.json()) as { places?: { id: string; displayName?: { text: string }; formattedAddress?: string; location: LatLng }[] };
    return (body.places ?? []).map((p) => ({
      id: `g-${p.id}`,
      name: p.displayName?.text ?? 'Place',
      address: p.formattedAddress ?? '',
      coordinate: p.location,
      distanceMeters: near ? haversine(near, p.location) : undefined,
      source: 'google' as const,
    }));
  }
  const bias = near ? `&lat=${near.latitude}&lon=${near.longitude}&location_bias_scale=0.6&zoom=15` : '';
  const res = await upstream(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=en${bias}`, { headers: { 'User-Agent': 'LiveRoute-prototype' } }, 'Photon');
  const body = (await res.json()) as { features?: { geometry: { coordinates: [number, number] }; properties: Record<string, string | number | undefined> }[] };
  return (body.features ?? []).map((f) => {
    const c = { latitude: f.geometry.coordinates[1], longitude: f.geometry.coordinates[0] };
    const p = f.properties;
    return {
      id: `osm-${p.osm_id ?? `${c.latitude},${c.longitude}`}`,
      name: String(p.name ?? p.street ?? p.locality ?? 'Place'),
      address: [p.street, p.locality ?? p.district, p.city].filter(Boolean).join(', '),
      coordinate: c,
      distanceMeters: near ? haversine(near, c) : undefined,
      source: 'osm' as const,
    };
  });
}

export async function reverse(c: LatLng): Promise<{ place: PlaceResult | null; descriptors: string[] }> {
  if (env.google.mapsKey) {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${c.latitude},${c.longitude}&extra_computations=ADDRESS_DESCRIPTORS&key=${env.google.mapsKey}`;
    const res = await upstream(url, {}, 'Google Geocoding');
    const body = (await res.json()) as {
      results?: { place_id: string; formatted_address: string; geometry: { location: { lat: number; lng: number } } }[];
      address_descriptor?: { landmarks?: { display_name?: { text?: string }; spatial_relationship?: string; straight_line_distance_meters?: number }[] };
    };
    const r = body.results?.[0];
    const descriptors = (body.address_descriptor?.landmarks ?? [])
      .slice(0, 5)
      .map((l) => [l.spatial_relationship?.toLowerCase().replace(/_/g, ' '), l.display_name?.text].filter(Boolean).join(' '))
      .filter(Boolean);
    return {
      place: r
        ? { id: `g-${r.place_id}`, name: r.formatted_address.split(',')[0], address: r.formatted_address.split(',').slice(1).join(',').trim(), coordinate: { latitude: r.geometry.location.lat, longitude: r.geometry.location.lng }, source: 'google' }
        : null,
      descriptors,
    };
  }
  const res = await upstream(`https://photon.komoot.io/reverse?lat=${c.latitude}&lon=${c.longitude}&lang=en`, { headers: { 'User-Agent': 'LiveRoute-prototype' } }, 'Photon');
  const body = (await res.json()) as { features?: { geometry: { coordinates: [number, number] }; properties: Record<string, string | undefined> }[] };
  const f = body.features?.[0];
  return {
    place: f
      ? { id: 'osm-rev', name: f.properties.name ?? f.properties.street ?? 'Location', address: [f.properties.locality ?? f.properties.district, f.properties.city].filter(Boolean).join(', '), coordinate: c, source: 'osm' }
      : null,
    descriptors: [],
  };
}
