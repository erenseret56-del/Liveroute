/**
 * Turns an agent's spoken correction into updated doorstep directions.
 * Backend (Gemini) when configured; otherwise a transparent rule-based merge.
 */
import { api, describeError } from '@/services/api/client';
import { parseAddressLocally } from '@/services/ai/localParser';
import type { DirectionStep, ResultSource, StructuredAddress } from '@/types';

export interface CorrectionProposal {
  correctedInstructions: DirectionStep[];
  addedVisualClues: string[];
  removedLandmarks: string[];
  gateDescription: string | null;
  summary: string;
  source: ResultSource;
  fallbackReason: string | null;
}

const CLOSED_PATTERN = /\b(?:the\s+)?([a-z][a-z\s]{1,30}?)\s+(?:has|is|was)\s+(?:now\s+)?(?:closed|shut|gone|demolished|removed|band)\b|\b([a-z][a-z\s]{1,30}?)\s+band\s+ho\s+(?:gaya|gayi|gai)\b/i;

function localCorrection(previous: StructuredAddress, transcript: string): CorrectionProposal {
  const parsed = parseAddressLocally(transcript, previous.language);
  const lower = transcript.toLowerCase();
  const removedLandmarks: string[] = [];
  const closed = lower.match(CLOSED_PATTERN);
  if (closed) {
    const name = (closed[1] ?? closed[2] ?? '').trim();
    for (const l of previous.landmarks) {
      if (name && l.toLowerCase().includes(name.split(' ').pop() ?? '')) removedLandmarks.push(l);
    }
  }

  // Keep the customer's original steps (minus the old "arrive" step), then append what the agent learned on the ground.
  const kept = previous.directions.filter((d) => d.maneuver !== 'arrive');
  const agentSteps = parsed.directions.filter((d) => d.maneuver !== 'arrive');
  const learned: DirectionStep[] = [];

  const sentences = transcript
    .split(/(?<=[.!?।])\s+|,\s*(?=(?:use|take|the|gate|entrance|go|ring|call)\b)/i)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const s of sentences) {
    const sl = s.toLowerCase();
    if (/\b(behind|back|peeche|piche|rear|side|second entrance|another entrance|other gate|use the|ring|bell|call|locked|closed|band)\b/.test(sl)) {
      learned.push({ step: 0, instruction: s.replace(/^[a-z]/, (c) => c.toUpperCase()).replace(/[.]+$/, ''), original: s, maneuver: 'other' });
    }
  }

  const newSteps = [...kept];
  for (const st of agentSteps) if (!newSteps.some((k) => k.instruction === st.instruction)) newSteps.push(st);
  for (const st of learned) if (!newSteps.some((k) => k.instruction.toLowerCase() === st.instruction.toLowerCase())) newSteps.push(st);
  // Prefer the agent's own on-ground gate/entrance notes over generic parsed clues.
  const gateNotes = learned.filter((l) => /gate|entrance|door/i.test(l.instruction)).map((l) => l.instruction);
  const gate = gateNotes.length ? gateNotes.join('; ') : parsed.gateDescription ?? previous.gateDescription;
  const arrive = previous.directions.find((d) => d.maneuver === 'arrive');
  if (arrive) newSteps.push(arrive);
  newSteps.forEach((d, i) => (d.step = i + 1));

  const added = parsed.visualClues.filter((c) => !previous.visualClues.includes(c));
  const parts: string[] = [];
  if (learned.length || agentSteps.length) parts.push(`${learned.length + agentSteps.length} new on-ground instruction${learned.length + agentSteps.length === 1 ? '' : 's'}`);
  if (removedLandmarks.length) parts.push(`landmark no longer valid: ${removedLandmarks.join(', ')}`);
  if (gate && gate !== previous.gateDescription) parts.push('gate details updated');
  if (added.length) parts.push(`new clue: ${added.join(', ')}`);

  return {
    correctedInstructions: newSteps,
    addedVisualClues: added,
    removedLandmarks,
    gateDescription: gate ?? null,
    summary: parts.length ? capitalizeFirst(parts.join('; ')) : 'Agent note added to the directions',
    source: 'local-parser',
    fallbackReason: null,
  };
}

function capitalizeFirst(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export async function proposeCorrection(previous: StructuredAddress, transcript: string, aiAvailable: boolean): Promise<CorrectionProposal> {
  if (aiAvailable) {
    try {
      const r = await api<Omit<CorrectionProposal, 'source' | 'fallbackReason'>>('/api/ai/correction', {
        method: 'POST',
        body: JSON.stringify({ previous, transcript }),
      });
      return {
        correctedInstructions: (r.correctedInstructions ?? []).map((d, i) => ({ ...d, step: i + 1 })),
        addedVisualClues: r.addedVisualClues ?? [],
        removedLandmarks: r.removedLandmarks ?? [],
        gateDescription: r.gateDescription ?? previous.gateDescription,
        summary: r.summary ?? 'Directions updated',
        source: 'gemini',
        fallbackReason: null,
      };
    } catch (e) {
      return { ...localCorrection(previous, transcript), fallbackReason: describeError(e) };
    }
  }
  return localCorrection(previous, transcript);
}

export function applyCorrection(previous: StructuredAddress, p: CorrectionProposal): StructuredAddress {
  return {
    ...previous,
    directions: p.correctedInstructions,
    visualClues: [...previous.visualClues, ...p.addedVisualClues.filter((c) => !previous.visualClues.includes(c))],
    landmarks: previous.landmarks.filter((l) => !p.removedLandmarks.includes(l)),
    gateDescription: p.gateDescription,
  };
}
