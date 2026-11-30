import { z } from 'zod';

export const ManeuverSchema = z.enum(['left', 'right', 'straight', 'uturn', 'arrive', 'other']);

export const DirectionStepSchema = z.object({
  step: z.number().int().optional(),
  instruction: z.string().min(1),
  original: z.string().optional().nullable(),
  maneuver: ManeuverSchema.optional().catch('other'),
});

/** The address-extraction JSON contract shared with the mobile app. */
export const StructuredAddressSchema = z.object({
  originalTranscript: z.string(),
  language: z.string(),
  landmarks: z.array(z.string()).default([]),
  streets: z.array(z.string()).default([]),
  directions: z.array(DirectionStepSchema).default([]),
  visualClues: z.array(z.string()).default([]),
  buildingDescription: z.string().nullable().default(null),
  houseNumber: z.string().nullable().default(null),
  floor: z.string().nullable().default(null),
  gateDescription: z.string().nullable().default(null),
  additionalInstructions: z.string().default(''),
  confidence: z.number().min(0).max(1).default(0),
  clarificationNeeded: z.array(z.string()).default([]),
});
export type StructuredAddress = z.infer<typeof StructuredAddressSchema>;

export const CorrectionSchema = z.object({
  correctedInstructions: z.array(DirectionStepSchema),
  addedVisualClues: z.array(z.string()).default([]),
  removedLandmarks: z.array(z.string()).default([]),
  gateDescription: z.string().nullable().default(null),
  summary: z.string().default('Directions updated'),
});

export const LatLngSchema = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) });

export const ExtractBody = z.object({ transcript: z.string().min(1).max(2000), language: z.string().min(1).max(20) });
export const CorrectionBody = z.object({ previous: StructuredAddressSchema.passthrough(), transcript: z.string().min(1).max(2000) });
export const TranslateBody = z.object({
  text: z.string().min(1).max(2000),
  source: z.string().min(2).max(10),
  target: z.string().min(2).max(10),
  targetLabel: z.string().max(60).optional(),
});
const MatchCandidateInput = z.object({
  orderId: z.string().min(1).max(64),
  addressText: z.string().max(300),
  locality: z.string().max(120),
  landmarks: z.array(z.string().max(120)).max(10),
  instructions: z.string().max(600),
  memory: z
    .object({
      landmarks: z.array(z.string()).max(10),
      visualClues: z.array(z.string()).max(10),
      gate: z.string().nullable(),
      directions: z.array(z.string()).max(20),
    })
    .nullable(),
});
export const MatchBody = z.object({ spoken: StructuredAddressSchema.passthrough(), candidates: z.array(MatchCandidateInput).min(1).max(30) });
export const MatchRankingSchema = z.object({
  rankings: z.array(z.object({ orderId: z.string(), score: z.number().min(0).max(1), explanation: z.string() })),
});

export const RouteBody = z.object({ from: LatLngSchema, to: LatLngSchema });
export const PlacesBody = z.object({ query: z.string().min(1).max(200), near: LatLngSchema.optional() });
