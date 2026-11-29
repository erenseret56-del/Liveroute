import type { LatLng } from '@/types';

const R = 6371000;
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

export function haversine(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function bearing(a: LatLng, b: LatLng): number {
  const y = Math.sin(toRad(b.longitude - a.longitude)) * Math.cos(toRad(b.latitude));
  const x =
    Math.cos(toRad(a.latitude)) * Math.sin(toRad(b.latitude)) -
    Math.sin(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.cos(toRad(b.longitude - a.longitude));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Decode a Google encoded polyline. */
export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let b: number;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}

/** Cumulative distance (m) at every vertex of a polyline. */
export function cumulativeDistances(line: LatLng[]): number[] {
  const out = [0];
  for (let i = 1; i < line.length; i++) out.push(out[i - 1] + haversine(line[i - 1], line[i]));
  return out;
}

/** Point at a given distance along a polyline. */
export function pointAlong(line: LatLng[], cum: number[], meters: number): { point: LatLng; index: number } {
  if (!line.length) throw new Error('Empty line');
  if (meters <= 0) return { point: line[0], index: 0 };
  const total = cum[cum.length - 1];
  if (meters >= total) return { point: line[line.length - 1], index: line.length - 1 };
  let i = 1;
  while (i < cum.length && cum[i] < meters) i++;
  const seg = cum[i] - cum[i - 1] || 1;
  const t = (meters - cum[i - 1]) / seg;
  const a = line[i - 1];
  const b = line[i];
  return {
    point: { latitude: a.latitude + (b.latitude - a.latitude) * t, longitude: a.longitude + (b.longitude - a.longitude) * t },
    index: i - 1,
  };
}

/** Closest progress (m along the line) for an arbitrary position. Approximate: nearest vertex projection. */
export function progressAlong(line: LatLng[], cum: number[], p: LatLng): number {
  let best = Infinity;
  let bestDist = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    // Equirectangular projection is fine at these scales.
    const kx = Math.cos(toRad(p.latitude)) * 111320;
    const ky = 110540;
    const ax = a.longitude * kx, ay = a.latitude * ky;
    const bx = b.longitude * kx, by = b.latitude * ky;
    const px = p.longitude * kx, py = p.latitude * ky;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    const cx = ax + t * dx, cy = ay + t * dy;
    const d = Math.hypot(px - cx, py - cy);
    if (d < best) {
      best = d;
      bestDist = cum[i] + t * (cum[i + 1] - cum[i]);
    }
  }
  return bestDist;
}

export function regionFor(points: LatLng[], padding = 1.4) {
  if (!points.length) return null;
  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const p of points) {
    minLat = Math.min(minLat, p.latitude);
    maxLat = Math.max(maxLat, p.latitude);
    minLng = Math.min(minLng, p.longitude);
    maxLng = Math.max(maxLng, p.longitude);
  }
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(0.004, (maxLat - minLat) * padding),
    longitudeDelta: Math.max(0.004, (maxLng - minLng) * padding),
  };
}
