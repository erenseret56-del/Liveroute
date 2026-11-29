/**
 * DIGIPIN — India Post's national geo-coded addressing grid.
 *
 * Port of the official open-source reference implementation published by
 * India Post / Department of Posts (github.com/INDIAPOST-gov/digipin, Apache-2.0).
 * Reference vectors: (13.11179621, 80.20264269) → 4T396F42L7; 4P3JK852C9 → (12.971601, 77.594584).
 * The bounding box (2.5°N–38.5°N, 63.5°E–99.5°E) is split 4×4 at each of 10
 * levels; each cell maps to one symbol of the 16-character grid below. The final
 * cell is ~3.8 m × 3.8 m, so the code is only as precise as the GPS fix behind it.
 *
 * Since the 2026-05 reference update, DIGIPINs are a continuous 10-character string
 * with no separators. Codes are never random: they are a pure function of coordinates.
 */
import type { LatLng } from '@/types';

const GRID: string[][] = [
  ['F', 'C', '9', '8'],
  ['J', '3', '2', '7'],
  ['K', '4', '5', '6'],
  ['L', 'M', 'P', 'T'],
];

export const DIGIPIN_BOUNDS = { minLat: 2.5, maxLat: 38.5, minLon: 63.5, maxLon: 99.5 } as const;

export class DigipinRangeError extends Error {}

export function isWithinDigipinBounds({ latitude, longitude }: LatLng): boolean {
  return (
    latitude >= DIGIPIN_BOUNDS.minLat &&
    latitude <= DIGIPIN_BOUNDS.maxLat &&
    longitude >= DIGIPIN_BOUNDS.minLon &&
    longitude <= DIGIPIN_BOUNDS.maxLon
  );
}

export function encodeDigipin({ latitude: lat, longitude: lon }: LatLng): string {
  if (!isFinite(lat) || !isFinite(lon)) throw new DigipinRangeError('Invalid coordinates.');
  if (lat < DIGIPIN_BOUNDS.minLat || lat > DIGIPIN_BOUNDS.maxLat)
    throw new DigipinRangeError('Latitude is outside India’s DIGIPIN area.');
  if (lon < DIGIPIN_BOUNDS.minLon || lon > DIGIPIN_BOUNDS.maxLon)
    throw new DigipinRangeError('Longitude is outside India’s DIGIPIN area.');

  let minLat: number = DIGIPIN_BOUNDS.minLat;
  let maxLat: number = DIGIPIN_BOUNDS.maxLat;
  let minLon: number = DIGIPIN_BOUNDS.minLon;
  let maxLon: number = DIGIPIN_BOUNDS.maxLon;
  let code = '';

  for (let level = 1; level <= 10; level++) {
    const latDiv = (maxLat - minLat) / 4;
    const lonDiv = (maxLon - minLon) / 4;

    // Rows are counted from the top (north) of the cell, as in the reference implementation.
    let row = 3 - Math.floor((lat - minLat) / latDiv);
    let col = Math.floor((lon - minLon) / lonDiv);
    row = Math.max(0, Math.min(row, 3));
    col = Math.max(0, Math.min(col, 3));

    code += GRID[row][col];

    maxLat = minLat + latDiv * (4 - row);
    minLat = minLat + latDiv * (3 - row);
    minLon = minLon + lonDiv * col;
    maxLon = minLon + lonDiv;
  }
  return code;
}

/** Decode a DIGIPIN to the centre of its ~4 m cell. */
export function decodeDigipin(digipin: string): LatLng {
  const pin = digipin.replace(/-/g, '').toUpperCase();
  if (pin.length !== 10) throw new DigipinRangeError('A DIGIPIN has 10 characters.');

  let minLat: number = DIGIPIN_BOUNDS.minLat;
  let maxLat: number = DIGIPIN_BOUNDS.maxLat;
  let minLon: number = DIGIPIN_BOUNDS.minLon;
  let maxLon: number = DIGIPIN_BOUNDS.maxLon;

  for (const ch of pin) {
    let ri = -1;
    let ci = -1;
    for (let r = 0; r < 4 && ri < 0; r++) {
      const c = GRID[r].indexOf(ch);
      if (c >= 0) {
        ri = r;
        ci = c;
      }
    }
    if (ri < 0) throw new DigipinRangeError(`Invalid DIGIPIN character “${ch}”.`);

    const latDiv = (maxLat - minLat) / 4;
    const lonDiv = (maxLon - minLon) / 4;
    const lat1 = maxLat - latDiv * (ri + 1);
    const lat2 = maxLat - latDiv * ri;
    const lon1 = minLon + lonDiv * ci;
    const lon2 = minLon + lonDiv * (ci + 1);
    minLat = lat1;
    maxLat = lat2;
    minLon = lon1;
    maxLon = lon2;
  }
  return { latitude: (minLat + maxLat) / 2, longitude: (minLon + maxLon) / 2 };
}

/** Safe wrapper for UI code. */
export function tryEncodeDigipin(c: LatLng | null): { code: string | null; error: string | null } {
  if (!c) return { code: null, error: 'Confirm the doorstep on the map to generate a DIGIPIN.' };
  try {
    return { code: encodeDigipin(c), error: null };
  } catch (e) {
    return { code: null, error: e instanceof Error ? e.message : 'Could not generate DIGIPIN.' };
  }
}
