/**
 * Map services facade: routing, place search, reverse geocoding, landmark matching.
 * Uses the backend (Google Maps Platform) when it is configured, otherwise
 * OpenStreetMap services directly. Every result carries its provider.
 */
import { api } from '@/services/api/client';
import { haversine } from '@/services/maps/geo';
import { osmReverse, osmRoute, osmSearch } from '@/services/maps/osm';
import type { LandmarkMatch, LatLng, PlaceResult, RouteResult } from '@/types';

let useBackend = false;
export function setMapsBackend(enabled: boolean) {
  useBackend = enabled;
}

export async function getRoute(from: LatLng, to: LatLng): Promise<RouteResult> {
  if (useBackend) {
    try {
      return await api<RouteResult>('/api/maps/route', { method: 'POST', body: JSON.stringify({ from, to }) });
    } catch {
      // fall through to OSM — still a real routing service
    }
  }
  return osmRoute(from, to);
}

export async function searchPlaces(query: string, near?: LatLng): Promise<PlaceResult[]> {
  if (useBackend) {
    try {
      return await api<PlaceResult[]>('/api/maps/places', { method: 'POST', body: JSON.stringify({ query, near }) });
    } catch {
      /* fall back */
    }
  }
  return osmSearch(query, near);
}

export interface ReverseResult {
  place: PlaceResult | null;
  /** Nearby landmarks from Google Address Descriptors, when available. */
  descriptors: string[];
}

export async function reverseGeocode(c: LatLng): Promise<ReverseResult> {
  if (useBackend) {
    try {
      return await api<ReverseResult>('/api/maps/reverse', { method: 'POST', body: JSON.stringify(c) });
    } catch {
      /* fall back */
    }
  }
  return { place: await osmReverse(c), descriptors: [] };
}

const SYNONYMS: [RegExp, string][] = [
  [/\bmandir\b/i, 'temple'],
  [/\bmasjid\b/i, 'mosque'],
  [/\bdukaan\b|\bdukan\b/i, 'shop'],
  [/\bshiv\b/i, 'shiva'],
];

function cleanLandmark(l: string): string {
  return l.replace(/\(.*?\)/g, '').replace(/\b(lane|galli|gali|road)\b/gi, '').trim();
}

/**
 * Match spoken landmarks against real places near the order location.
 * - matched: one clear candidate within 1.5 km
 * - ambiguous: several plausible candidates → customer must pick
 * - unresolved: nothing nearby → customer must confirm on the map
 * Never reports a match that the search service did not return.
 */
export async function matchLandmarks(landmarks: string[], near: LatLng, radiusMeters = 1500): Promise<LandmarkMatch[]> {
  const out: LandmarkMatch[] = [];
  for (const landmark of landmarks) {
    const base = cleanLandmark(landmark);
    const queries = [base];
    let alt = base;
    for (const [re, rep] of SYNONYMS) alt = alt.replace(re, rep);
    if (alt.toLowerCase() !== base.toLowerCase()) queries.push(alt);

    let candidates: PlaceResult[] = [];
    for (const q of queries) {
      if (!q) continue;
      try {
        const found = await searchPlaces(q, near);
        candidates = found
          .map((p) => ({ ...p, distanceMeters: p.distanceMeters ?? haversine(near, p.coordinate) }))
          .filter((p) => (p.distanceMeters ?? Infinity) <= radiusMeters)
          .sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
        if (candidates.length) break;
      } catch {
        candidates = [];
      }
    }
    if (!candidates.length) out.push({ landmark, status: 'unresolved' });
    else if (candidates.length === 1 || (candidates[1].distanceMeters ?? 0) - (candidates[0].distanceMeters ?? 0) > 400)
      out.push({ landmark, status: 'matched', place: candidates[0], candidates: candidates.slice(0, 4) });
    else out.push({ landmark, status: 'ambiguous', candidates: candidates.slice(0, 4) });
  }
  return out;
}
