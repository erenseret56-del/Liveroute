/**
 * Active-order matching: which of the partner's active orders is the caller?
 *
 * Every candidate gets an explainable score built from independent signals
 * (landmark, gate/visual clues, turn direction, locality, building type, street,
 * proximity). Signals only count when both sides have information, so missing data
 * is never treated as agreement. The partner always confirms; LiveRoute never
 * auto-selects, and flags ambiguous or low-confidence results.
 */
import { api, describeError } from '@/services/api/client';
import { parseAddressLocally } from '@/services/ai/localParser';
import { haversine } from '@/services/maps/geo';
import { findMemory } from '@/services/memory/memory';
import type { ActiveOrder, AddressMemory, LatLng, MatchCandidate, MatchClue, MatchResult, MatchSignal, StructuredAddress } from '@/types';
import { formatDistance } from '@/utils/format';

const WEIGHTS: Record<MatchSignal, number> = {
  landmark: 0.32,
  visual: 0.22,
  direction: 0.16,
  locality: 0.12,
  building: 0.07,
  street: 0.06,
  proximity: 0.05,
};

export const AMBIGUITY_MARGIN = 0.1;
export const CONFIDENCE_FLOOR = 0.35;

/** Hinglish / Indian-language landmark words → shared canonical tokens. */
const SYNONYMS: Record<string, string> = {
  mandir: 'temple', gudi: 'temple', devasthana: 'temple', devasthanam: 'temple', koil: 'temple', kovil: 'temple', alayam: 'temple', devalaya: 'temple',
  masjid: 'mosque', pharmacy: 'medical', chemist: 'medical', chemists: 'medical', medicals: 'medical', medplus: 'medical', medicine: 'medical', drugstore: 'medical',
  dukaan: 'shop', dukan: 'shop', store: 'shop', stores: 'shop', apartments: 'apartment', flat: 'apartment', flats: 'apartment', residency: 'apartment',
  society: 'apartment', enclave: 'apartment', ghar: 'house', makaan: 'house', makan: 'house', home: 'house', shiv: 'shiva', siva: 'shiva',
  ganesh: 'ganesha', ganapati: 'ganesha', ganapathi: 'ganesha', vinayaka: 'ganesha', vinayak: 'ganesha', pillaiyar: 'ganesha',
  neeli: 'blue', neela: 'blue', neele: 'blue', laal: 'red', lal: 'red', hara: 'green', hari: 'green', peela: 'yellow', peeli: 'yellow',
  safed: 'white', kala: 'black', kaala: 'black', darwaza: 'door', darwaja: 'door', galli: 'lane', gali: 'lane',
};

/** Low-information words: still count, but weakly. */
const GENERIC: Record<string, number> = { shop: 0.3, temple: 0.5, lane: 0.25, road: 0.2, main: 0.2, cross: 0.2, street: 0.2, building: 0.3, apartment: 0.3, house: 0.2, stop: 0.3, complex: 0.4 };
const STOP = new Set(['the', 'a', 'an', 'near', 'next', 'to', 'of', 'and', 'ke', 'ki', 'ka', 'paas', 'wala', 'wali', 'wale', 'opposite', 'behind', 'from', 'take', 'then', 'with', 'on', 'at', 'in', 'is', 'it', 'no', 'floor', 'call', 'arrival', 'ring', 'twice']);
const COLORS = new Set(['blue', 'red', 'green', 'yellow', 'white', 'black', 'orange', 'pink', 'brown', 'grey', 'silver']);
const OBJECTS = new Set(['gate', 'door', 'house', 'building', 'wall', 'apartment', 'shutter']);

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ') // drop the original-script copy in "Shiv Temple (శివాలయం)"
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !STOP.has(t))
    .map((t) => SYNONYMS[t] ?? t);
}

const weightOf = (t: string) => (/^\d/.test(t) ? 0.4 : GENERIC[t] ?? 1);

function weightedOverlap(spoken: string[], target: Set<string>): number {
  const uniq = [...new Set(spoken)];
  const total = uniq.reduce((s, t) => s + weightOf(t), 0);
  if (!total) return 0;
  return uniq.reduce((s, t) => s + (target.has(t) ? weightOf(t) : 0), 0) / total;
}

interface Source {
  label: string;
  text: string;
}

function orderSources(order: ActiveOrder, memory?: AddressMemory): Source[] {
  const s: Source[] = order.landmarks.map((l) => ({ label: 'order landmark', text: l }));
  if (order.instructions) s.push({ label: 'delivery instructions', text: order.instructions });
  s.push({ label: 'address', text: order.addressText });
  if (memory) {
    for (const l of memory.structured.landmarks) s.push({ label: 'address memory', text: l });
    for (const c of memory.structured.visualClues) s.push({ label: 'address memory', text: c });
    if (memory.structured.gateDescription) s.push({ label: 'address memory', text: memory.structured.gateDescription });
    if (memory.structured.buildingDescription) s.push({ label: 'address memory', text: memory.structured.buildingDescription });
  }
  return s;
}

function colourObjectPairs(text: string): [string, string][] {
  const t = tokens(text);
  const pairs: [string, string][] = [];
  for (let i = 0; i < t.length; i++) {
    if (!COLORS.has(t[i])) continue;
    for (let j = i + 1; j < Math.min(t.length, i + 3); j++) if (OBJECTS.has(t[j])) pairs.push([t[i], t[j]]);
  }
  return pairs;
}

function turns(s: StructuredAddress): ('left' | 'right')[] {
  return s.directions.map((d) => d.maneuver).filter((m): m is 'left' | 'right' => m === 'left' || m === 'right');
}

function buildingKind(text: string): 'apartment' | 'house' | null {
  const t = new Set(tokens(text));
  if (t.has('apartment')) return 'apartment';
  if (t.has('house') || t.has('villa')) return 'house';
  return null;
}

function scoreOrder(spoken: StructuredAddress, order: ActiveOrder, memory: AddressMemory | undefined, position: LatLng | null, knownLocalityTokens: Set<string>): MatchCandidate {
  const signals: Partial<Record<MatchSignal, number>> = {};
  const clues: MatchClue[] = [];
  const sources = orderSources(order, memory);
  const allTokens = new Set(sources.flatMap((s) => tokens(s.text)));
  let usedMemory = false;

  // Landmarks
  if (spoken.landmarks.length) {
    const per = spoken.landmarks.map((l) => {
      const lt = tokens(l);
      const score = weightedOverlap(lt, allTokens);
      if (score >= 0.5) {
        const src = sources.find((s) => weightedOverlap(lt, new Set(tokens(s.text))) >= 0.5);
        if (src?.label === 'address memory') usedMemory = true;
        const shown = src && src.label !== 'delivery instructions' ? `“${src.text}”` : 'the delivery instructions';
        clues.push({ signal: 'landmark', supports: true, text: `“${l.replace(/\s*\(.*?\)/, '')}” matches ${shown}${src && src.label !== 'delivery instructions' ? ` (${src.label})` : ''}` });
      }
      return score;
    });
    signals.landmark = per.reduce((a, b) => a + b, 0) / per.length;
    if (signals.landmark < 0.3) clues.push({ signal: 'landmark', supports: false, text: `No mention of ${spoken.landmarks.map((l) => `“${l.replace(/\s*\(.*?\)/, '')}”`).join(', ')}` });
  }

  // Visual clues (gate colour etc.)
  const spokenPairs = [...spoken.visualClues, spoken.gateDescription ?? '', spoken.buildingDescription ?? ''].flatMap(colourObjectPairs);
  if (spokenPairs.length) {
    const orderPairs = sources.flatMap((s) => colourObjectPairs(s.text).map((p) => ({ p, src: s })));
    let total = 0;
    const seen = new Set<string>();
    for (const [c, o] of spokenPairs) {
      if (seen.has(`${c}-${o}`)) continue;
      seen.add(`${c}-${o}`);
      const exact = orderPairs.find((x) => x.p[0] === c && (x.p[1] === o || OBJECTS.has(x.p[1])));
      const clash = orderPairs.find((x) => x.p[0] !== c && x.p[1] === o);
      if (exact) {
        total += exact.p[1] === o ? 1 : 0.7;
        if (exact.src.label === 'address memory') usedMemory = true;
        clues.push({ signal: 'visual', supports: true, text: `${cap(c)} ${o} noted in ${exact.src.label}` });
      } else if (clash) {
        clues.push({ signal: 'visual', supports: false, text: `${cap(o)} colour differs: ${clash.src.label} says ${clash.p[0]}` });
      }
    }
    const anyColourInfo = orderPairs.length > 0;
    if (anyColourInfo) signals.visual = total / seen.size;
  }

  // Direction consistency (only when the order has known turns)
  const spokenTurns = turns(spoken);
  if (spokenTurns.length) {
    const fromMemory = memory ? turns(memory.structured) : [];
    const fromInstructions = turns(parseAddressLocally(order.instructions, 'en'));
    const orderTurns = fromMemory.length ? fromMemory : fromInstructions;
    if (orderTurns.length) {
      const agree = spokenTurns[0] === orderTurns[0];
      signals.direction = agree ? 1 : 0;
      if (fromMemory.length) usedMemory = true;
      clues.push({
        signal: 'direction',
        supports: agree,
        text: agree ? `First turn ${spokenTurns[0]} matches ${fromMemory.length ? 'address memory' : 'delivery instructions'}` : `First turn differs: ${fromMemory.length ? 'memory' : 'instructions'} say ${orderTurns[0]}`,
      });
    }
  }

  // Locality — only if the caller mentioned a known locality word
  const spokenAll = tokens([spoken.originalTranscript, ...spoken.streets].join(' '));
  const spokenLocality = spokenAll.filter((t) => knownLocalityTokens.has(t) && weightOf(t) === 1);
  if (spokenLocality.length) {
    const orderLoc = new Set(tokens(order.locality));
    const hit = spokenLocality.filter((t) => orderLoc.has(t));
    signals.locality = hit.length / spokenLocality.length;
    clues.push({ signal: 'locality', supports: hit.length > 0, text: hit.length ? `Locality matches ${order.locality}` : `Caller mentioned ${spokenLocality.join(', ')}, order is in ${order.locality}` });
  }

  // Building type
  const spokenKind = spoken.buildingDescription ? buildingKind(spoken.buildingDescription) : null;
  if (spokenKind) {
    const orderKind = buildingKind([order.addressText, order.instructions, memory?.structured.buildingDescription ?? ''].join(' '));
    if (orderKind) {
      signals.building = orderKind === spokenKind ? 1 : 0;
      clues.push({ signal: 'building', supports: orderKind === spokenKind, text: orderKind === spokenKind ? `Building is an ${spokenKind === 'apartment' ? 'apartment' : 'independent house'}` : `Order looks like ${orderKind === 'apartment' ? 'an apartment' : 'a house'}` });
    }
  }

  // Street names
  if (spoken.streets.length) {
    const addr = new Set(tokens(order.addressText));
    const hits = spoken.streets.filter((st) => tokens(st).every((t) => addr.has(t)));
    signals.street = hits.length ? 1 : 0;
    if (hits.length) clues.push({ signal: 'street', supports: true, text: `Street ${hits[0]} matches the address` });
  }

  // Proximity
  let distanceMeters: number | null = null;
  if (position && order.coordinate) {
    distanceMeters = haversine(position, order.coordinate);
    signals.proximity = Math.max(0, 1 - distanceMeters / 6000);
  }

  let weight = 0;
  let sum = 0;
  for (const [k, v] of Object.entries(signals) as [MatchSignal, number][]) {
    weight += WEIGHTS[k];
    sum += WEIGHTS[k] * v;
  }
  const raw = weight ? sum / weight : 0;
  // Few independent signals → less certainty.
  const evidence = 0.6 + 0.4 * Math.min(1, (weight - (signals.proximity != null ? WEIGHTS.proximity : 0)) / 0.6);
  const score = Math.max(0, Math.min(1, raw * evidence));

  return {
    orderId: order.id,
    score: Number(score.toFixed(3)),
    signals,
    clues,
    explanation: explain(clues, distanceMeters),
    usedMemory,
    distanceMeters,
    source: 'local-parser',
  };
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function explain(clues: MatchClue[], distance: number | null): string {
  const yes = [...new Set(clues.filter((c) => c.supports).map((c) => c.signal))];
  const no = [...new Set(clues.filter((c) => !c.supports).map((c) => c.signal))];
  const name: Record<MatchSignal, string> = { landmark: 'landmark', visual: 'gate/visual clue', direction: 'turn direction', locality: 'locality', building: 'building type', street: 'street', proximity: 'distance' };
  const list = (xs: MatchSignal[]) => xs.map((x) => name[x]).join(', ');
  const parts: string[] = [];
  if (yes.length) parts.push(`${cap(list(yes))} agree${yes.length === 1 ? 's' : ''}`);
  if (no.length) parts.push(`${list(no)} ${no.length === 1 ? 'does' : 'do'} not`);
  if (!parts.length) parts.push('Few clues to compare');
  if (distance != null) parts.push(`${formatDistance(distance)} from you`);
  return parts.join(' · ');
}

export function matchLocally(spoken: StructuredAddress, orders: ActiveOrder[], memories: AddressMemory[], position: LatLng | null): MatchResult {
  const knownLocality = new Set(orders.flatMap((o) => tokens(o.locality)));
  const candidates = orders
    .map((o) => scoreOrder(spoken, o, findMemory(o, memories), position, knownLocality))
    .sort((a, b) => b.score - a.score);
  return finalize(candidates, 'local-parser', null);
}

function finalize(candidates: MatchCandidate[], source: MatchResult['source'], fallbackReason: string | null): MatchResult {
  const [a, b] = candidates;
  return {
    candidates,
    ambiguous: !!a && !!b && a.score - b.score < AMBIGUITY_MARGIN,
    lowConfidence: !a || a.score < CONFIDENCE_FLOOR,
    source,
    fallbackReason,
  };
}

interface AiRanking {
  orderId: string;
  score: number;
  explanation: string;
}

/**
 * Rank with the explainable local engine, then — when the backend has Gemini —
 * blend in an AI judgement over the same evidence. Falls back to local-only on error.
 */
export async function matchOrders(
  spoken: StructuredAddress,
  orders: ActiveOrder[],
  memories: AddressMemory[],
  position: LatLng | null,
  aiAvailable: boolean,
): Promise<MatchResult> {
  const local = matchLocally(spoken, orders, memories, position);
  if (!aiAvailable || !orders.length) return local;
  try {
    const r = await api<{ rankings: AiRanking[] }>('/api/ai/match', {
      method: 'POST',
      body: JSON.stringify({
        spoken,
        candidates: orders.map((o) => {
          const m = findMemory(o, memories);
          return {
            orderId: o.id,
            addressText: o.addressText,
            locality: o.locality,
            landmarks: o.landmarks,
            instructions: o.instructions,
            memory: m ? { landmarks: m.structured.landmarks, visualClues: m.structured.visualClues, gate: m.structured.gateDescription, directions: m.structured.directions.map((d) => d.instruction) } : null,
          };
        }),
      }),
    });
    const byId = new Map(r.rankings.map((x) => [x.orderId, x]));
    const blended = local.candidates
      .map((c) => {
        const ai = byId.get(c.orderId);
        if (!ai) return c;
        return { ...c, score: Number((0.5 * c.score + 0.5 * Math.max(0, Math.min(1, ai.score))).toFixed(3)), explanation: ai.explanation || c.explanation, source: 'gemini' as const };
      })
      .sort((a, b) => b.score - a.score);
    return finalize(blended, 'gemini', null);
  } catch (e) {
    return { ...local, fallbackReason: describeError(e) };
  }
}
