/**
 * Regression check for customer matching: every simulated demo call must rank its
 * intended order first, confidently and unambiguously, using only on-device logic.
 * Run: npm run check:matching
 */
import { buildDemoState, DEMO_CALLS, DEMO_HUB } from '@/data/demo';
import { parseAddressLocally } from '@/services/ai/localParser';
import { matchLocally } from '@/services/matching/matchOrders';

const EXPECTED: Record<string, string> = {
  'call-medical': 'sw-48213',
  'call-temple': 'sw-48227',
  'call-ganesha': 'sw-48255',
  'call-bda': 'zo-77141',
  'call-medical-z': 'zo-77120',
  'call-pattalamma': 'ot-5102',
};

const state = buildDemoState();
let failed = 0;

for (const call of DEMO_CALLS) {
  const spoken = parseAddressLocally(call.transcript, call.language);
  const orders = state.orders.filter((o) => o.platform === call.platform && o.status !== 'delivered');
  const result = matchLocally(spoken, orders, state.memories, DEMO_HUB.coordinate);
  const [top, second] = result.candidates;
  const want = EXPECTED[call.id];
  const ok = top?.orderId === want && !result.ambiguous && !result.lowConfidence;
  if (!ok) failed++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${call.id.padEnd(16)} top=${top?.orderId} ${(top?.score ?? 0).toFixed(2)}  next=${second?.orderId ?? '-'} ${(second?.score ?? 0).toFixed(2)}  expected=${want}`,
  );
}

if (failed) {
  console.error(`${failed} matching check(s) failed`);
  process.exit(1);
}
console.log('All matching checks passed');
