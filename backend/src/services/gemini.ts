/**
 * Gemini (Google Generative Language API) — address extraction, correction merging,
 * and fallback translation. Always asks for JSON and validates it with zod.
 */
import type { z } from 'zod';

import { env } from '../config/env.js';
import { HttpError, notConfigured, upstream } from '../middleware/errors.js';
import { CorrectionSchema, MatchRankingSchema, StructuredAddressSchema, type StructuredAddress } from './schemas.js';

const EXTRACTION_SYSTEM = `You convert spoken Indian delivery directions into structured JSON for a delivery rider.
Input is a speech transcript in any Indian language or code-mixed speech (Hinglish, Tanglish, etc.).

Return ONLY a JSON object with exactly these keys:
{
  "originalTranscript": string,            // the transcript, unchanged
  "language": string,                      // language code given by the caller
  "landmarks": string[],                   // named places used as reference points, as the customer named them (e.g. "Shiv Mandir", "Iyengar Bakery", "Medical shop"). Transliterate to Latin script and keep the original in parentheses if it was not in Latin script.
  "streets": string[],                     // street / road names mentioned ("11th Main", "Temple Street"), else []
  "directions": [{ "step": number, "instruction": string, "original": string, "maneuver": "left"|"right"|"straight"|"uturn"|"arrive"|"other" }],
                                           // ordered steps. "instruction" is short, imperative, in English (e.g. "Take the first left"). "original" is the customer's exact words for that step, in the original language/script.
  "visualClues": string[],                 // things to look for: colours, gates, trees, shop signs (e.g. "Blue gate")
  "buildingDescription": string|null,      // the destination building ("Apartment with blue gate", "Independent house"), else null
  "houseNumber": string|null,
  "floor": string|null,
  "gateDescription": string|null,
  "additionalInstructions": string,        // anything else useful ("ring the bell twice"), else ""
  "confidence": number,                    // 0..1 — how complete and unambiguous the directions are
  "clarificationNeeded": string[]          // short questions to ask the customer when essential info is missing
}

Rules:
- NEVER invent details that are not in the transcript. If a house number, floor, landmark or gate is not mentioned, use null / [] and add a clarification question instead.
- Understand Indian expressions: "ek left" = first left, "seedha" = straight, "wali galli" = the lane with/near, "neeli/neela" = blue, "ke saamne" = opposite, "peeche" = behind, Telugu "edama" = left, "kudi" = right, Kannada "balakke" = right, Tamil "idathu" = left, etc.
- A phrase describing the destination house (e.g. "neeli gate wala ghar") becomes a final step with maneuver "arrive" and a visual clue.
- Keep steps in the order spoken. Do not add generic steps like "Start".
- Output valid JSON only, no markdown.`;

const CORRECTION_SYSTEM = `A delivery agent has just completed a delivery and spoke a correction about the customer's saved directions.
You receive the previous structured directions (JSON) and the agent's transcript.
Return ONLY JSON:
{
  "correctedInstructions": [{ "step": number, "instruction": string, "original": string, "maneuver": "left"|"right"|"straight"|"uturn"|"arrive"|"other" }],
  "addedVisualClues": string[],
  "removedLandmarks": string[],     // only landmarks the agent says no longer exist or are wrong
  "gateDescription": string|null,   // updated gate/entrance description, or the previous one if unchanged
  "summary": string                 // one short sentence describing what changed
}
Rules: keep correct previous steps, modify or insert steps the agent corrected, keep the final "arrive" step last.
Never invent information the agent did not say. Instructions in short imperative English; "original" holds the agent's own words for new steps.`;

async function generateJson<T>(system: string, user: string, schema: z.ZodType<T>): Promise<T> {
  if (!env.gemini.key) throw notConfigured('Gemini');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.gemini.model)}:generateContent`;
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await upstream(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.gemini.key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
        }),
      },
      'Gemini',
      30000,
    );
    const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    try {
      const cleaned = text.replace(/^```(?:json)?\s*|\s*```$/g, '');
      return schema.parse(JSON.parse(cleaned));
    } catch (e) {
      lastErr = e;
    }
  }
  console.error('[Gemini] invalid JSON after retry', lastErr);
  throw new HttpError(502, 'AI returned an invalid response.');
}

export async function extractAddress(transcript: string, language: string): Promise<StructuredAddress> {
  const r = await generateJson(EXTRACTION_SYSTEM, JSON.stringify({ language, transcript }), StructuredAddressSchema);
  return {
    ...r,
    originalTranscript: transcript,
    language,
    directions: r.directions.map((d, i) => ({ ...d, step: i + 1, original: d.original ?? undefined })),
  };
}

export async function proposeCorrection(previous: unknown, transcript: string) {
  const r = await generateJson(CORRECTION_SYSTEM, JSON.stringify({ previous, agentTranscript: transcript }), CorrectionSchema);
  return { ...r, correctedInstructions: r.correctedInstructions.map((d, i) => ({ ...d, step: i + 1, original: d.original ?? undefined })) };
}

export async function translateWithGemini(text: string, source: string, targetLabel: string): Promise<string> {
  const { z } = await import('zod');
  const r = await generateJson(
    'You translate short delivery conversations between Indian customers and delivery riders. Keep it natural, polite and brief. Keep landmark and place names as-is. Return ONLY JSON: {"text": string}.',
    JSON.stringify({ sourceLanguage: source, targetLanguage: targetLabel, text }),
    z.object({ text: z.string().min(1) }),
  );
  return r.text;
}

const MATCH_SYSTEM = `A delivery partner received a phone call from a customer giving spoken directions.
You receive the structured directions extracted from the call ("spoken") and the partner's ACTIVE orders ("candidates"),
each with its address, locality, landmarks and instructions the customer typed on the delivery platform, plus any
learned address memory. Decide how likely each candidate is the caller.

Return ONLY JSON: {"rankings": [{"orderId": string, "score": number, "explanation": string}]}
- score is 0..1. Compare landmarks (synonyms count: "medical shop" ≈ "pharmacy" ≈ "chemist"; "mandir" ≈ "temple"),
  gate/house colours, first turn direction, locality, building type (apartment vs house) and street names.
- A contradiction (different gate colour, opposite first turn, different locality) must lower the score.
- Missing information is NOT evidence; do not reward it.
- explanation: one short sentence citing the specific matching or conflicting clues. Never invent facts.
- Include every candidate exactly once.`;

export async function rankCandidates(spoken: unknown, candidates: unknown[]) {
  return generateJson(MATCH_SYSTEM, JSON.stringify({ spoken, candidates }), MatchRankingSchema);
}
