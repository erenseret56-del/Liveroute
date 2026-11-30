/**
 * Verifies the DIGIPIN port against India Post's published reference vectors.
 * Run: npm run check:digipin
 */
import { decodeDigipin, encodeDigipin } from '@/services/digipin/digipin';

let failed = 0;
function expect(name: string, ok: boolean, detail: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
  if (!ok) failed++;
}

const encoded = encodeDigipin({ latitude: 13.11179621, longitude: 80.20264269 });
expect('encode reference', encoded === '4T396F42L7', `got ${encoded}, expected 4T396F42L7`);

const decoded = decodeDigipin('4P3JK852C9');
const near = Math.abs(decoded.latitude - 12.971601) < 1e-5 && Math.abs(decoded.longitude - 77.594584) < 1e-5;
expect('decode reference', near, `got ${decoded.latitude.toFixed(6)}, ${decoded.longitude.toFixed(6)}, expected 12.971601, 77.594584`);

const roundTrip = encodeDigipin(decoded);
expect('round trip', roundTrip === '4P3JK852C9', `got ${roundTrip}`);

if (failed) {
  console.error(`${failed} DIGIPIN check(s) failed`);
  process.exit(1);
}
console.log('All DIGIPIN checks passed');
