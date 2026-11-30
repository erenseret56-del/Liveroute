/**
 * Address extraction engine.
 * Prefers the backend (Gemini, keys server-side). Falls back to the on-device rule
 * parser, and says so — the result's `source` is always shown to the user.
 */
import { api, ApiError, describeError } from '@/services/api/client';
import { parseAddressLocally } from '@/services/ai/localParser';
import type { DirectionStep, StructuredAddress } from '@/types';

export interface ExtractionOutcome {
  result: StructuredAddress;
  /** Set when the AI service was tried but failed and the local parser was used instead. */
  fallbackReason: string | null;
}

export function normalizeStructured(raw: Partial<StructuredAddress>, transcript: string, language: string): StructuredAddress {
  const directions: DirectionStep[] = Array.isArray(raw.directions)
    ? raw.directions
        .filter((d) => d && typeof d.instruction === 'string' && d.instruction.trim())
        .map((d, i) => ({ step: i + 1, instruction: d.instruction.trim(), original: d.original, maneuver: d.maneuver ?? 'other' }))
    : [];
  const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : []);
  const confidence = typeof raw.confidence === 'number' ? Math.max(0, Math.min(1, raw.confidence)) : 0;
  return {
    originalTranscript: raw.originalTranscript || transcript,
    language: raw.language || language,
    landmarks: strArr(raw.landmarks),
    streets: strArr(raw.streets),
    directions,
    visualClues: strArr(raw.visualClues),
    buildingDescription: raw.buildingDescription ?? null,
    houseNumber: raw.houseNumber ?? null,
    floor: raw.floor ?? null,
    gateDescription: raw.gateDescription ?? null,
    additionalInstructions: raw.additionalInstructions ?? '',
    confidence,
    clarificationNeeded: strArr(raw.clarificationNeeded),
    source: raw.source ?? 'gemini',
  };
}

export async function extractAddress(transcript: string, language: string, aiAvailable: boolean): Promise<ExtractionOutcome> {
  if (aiAvailable) {
    try {
      const raw = await api<Partial<StructuredAddress>>('/api/ai/extract', {
        method: 'POST',
        body: JSON.stringify({ transcript, language }),
      });
      return { result: normalizeStructured({ ...raw, source: 'gemini' }, transcript, language), fallbackReason: null };
    } catch (e) {
      const reason = e instanceof ApiError && e.kind === 'not-configured' ? null : describeError(e);
      return { result: parseAddressLocally(transcript, language), fallbackReason: reason ?? 'AI service unavailable.' };
    }
  }
  return { result: parseAddressLocally(transcript, language), fallbackReason: null };
}
