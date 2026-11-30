/**
 * Map services facade: routing, place search and reverse geocoding.
 * Uses the backend (Google Maps Platform) when it is configured, otherwise
 * OpenStreetMap services directly. Every result carries its provider.
 */
import { api } from '@/services/api/client';
import { osmReverse, osmRoute, osmSearch } from '@/services/maps/osm';
import type { LatLng, PlaceResult, RouteResult } from '@/types';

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
