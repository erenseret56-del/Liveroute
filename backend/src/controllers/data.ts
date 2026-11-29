/**
 * Address, delivery and correction data in Supabase. Every query runs with the
 * caller's JWT, so RLS policies in supabase/migrations enforce access:
 *  - customers see only their own addresses and deliveries
 *  - agents see only addresses of deliveries assigned to them
 */
import type { Response } from 'express';
import { z } from 'zod';

import type { AuthedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { DirectionStepSchema, LatLngSchema } from '../services/schemas.js';

const AddressBody = z.object({
  id: z.string().uuid().optional(),
  label: z.string().min(1).max(60),
  original_transcript: z.string().max(2000),
  language: z.string().max(20),
  coordinate: LatLngSchema.nullable(),
  landmarks: z.array(z.string()).max(20),
  directions: z.array(DirectionStepSchema).max(40),
  visual_clues: z.array(z.string()).max(20),
  house_number: z.string().nullable().optional(),
  floor: z.string().nullable().optional(),
  gate_description: z.string().nullable().optional(),
  additional_instructions: z.string().max(1000).optional(),
  digipin: z.string().regex(/^[2-9CFJKLMPT]{10}$/).nullable().optional(),
  is_default: z.boolean().optional(),
});

const CorrectionBody = z.object({
  delivery_id: z.string().uuid(),
  voice_transcript: z.string().min(1).max(2000),
  corrected_instructions: z.array(DirectionStepSchema).max(40),
  added_visual_clues: z.array(z.string()).max(20).default([]),
  gate_description: z.string().nullable().optional(),
  summary: z.string().max(300).optional(),
});

const StatusBody = z.object({ status: z.enum(['confirmed', 'assigned', 'picked_up', 'approaching', 'near', 'delivered']) });

function fail(error: { message: string; code?: string } | null, what: string) {
  if (!error) return;
  console.error(`[supabase] ${what}: ${error.message}`);
  throw new HttpError(error.code === '42501' ? 403 : 400, `Could not ${what}.`);
}

export async function listAddresses(req: AuthedRequest, res: Response) {
  const { data, error } = await req.db.from('addresses').select('*').order('created_at', { ascending: false });
  fail(error, 'load addresses');
  res.json(data);
}

export async function upsertAddress(req: AuthedRequest, res: Response) {
  const b = AddressBody.parse(req.body);
  const row = {
    ...(b.id ? { id: b.id } : {}),
    customer_id: req.userId,
    label: b.label,
    original_transcript: b.original_transcript,
    language: b.language,
    latitude: b.coordinate?.latitude ?? null,
    longitude: b.coordinate?.longitude ?? null,
    landmarks: b.landmarks,
    directions: b.directions,
    visual_clues: b.visual_clues,
    house_number: b.house_number ?? null,
    floor: b.floor ?? null,
    gate_description: b.gate_description ?? null,
    additional_instructions: b.additional_instructions ?? '',
    digipin: b.digipin ?? null,
    is_default: b.is_default ?? false,
  };
  const { data, error } = await req.db.from('addresses').upsert(row).select().single();
  fail(error, 'save address');
  res.status(b.id ? 200 : 201).json(data);
}

export async function deleteAddress(req: AuthedRequest, res: Response) {
  const id = z.string().uuid().parse(req.params.id);
  const { error } = await req.db.from('addresses').delete().eq('id', id);
  fail(error, 'delete address');
  res.status(204).end();
}

export async function listDeliveries(req: AuthedRequest, res: Response) {
  const { data, error } = await req.db.from('deliveries').select('*, address:addresses(*)').order('assigned_at', { ascending: false });
  fail(error, 'load deliveries');
  res.json(data);
}

export async function updateDeliveryStatus(req: AuthedRequest, res: Response) {
  const id = z.string().uuid().parse(req.params.id);
  const { status } = StatusBody.parse(req.body);
  const patch: Record<string, unknown> = { status };
  if (status === 'delivered') patch.delivered_at = new Date().toISOString();
  const { data, error } = await req.db.from('deliveries').update(patch).eq('id', id).select().single();
  fail(error, 'update delivery');
  res.json(data);
}

/** Agent correction: recorded + applied atomically by a SECURITY DEFINER function that checks assignment. */
export async function addCorrection(req: AuthedRequest, res: Response) {
  const addressId = z.string().uuid().parse(req.params.id);
  const b = CorrectionBody.parse(req.body);
  const { data, error } = await req.db.rpc('apply_address_correction', {
    p_address_id: addressId,
    p_delivery_id: b.delivery_id,
    p_voice_transcript: b.voice_transcript,
    p_corrected_instructions: b.corrected_instructions,
    p_added_visual_clues: b.added_visual_clues,
    p_gate_description: b.gate_description ?? null,
    p_summary: b.summary ?? null,
  });
  fail(error, 'save correction');
  res.status(201).json(data);
}
