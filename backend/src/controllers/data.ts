/**
 * Partner data in Supabase: orders, call sessions, address memory, corrections.
 * Every query runs with the caller's JWT, so the RLS policies in
 * supabase/migrations decide access (partners see only their own orders and calls,
 * and only the address memory for doors they are currently delivering to).
 */
import type { Response } from 'express';
import { z } from 'zod';

import type { AuthedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { DirectionStepSchema, StructuredAddressSchema } from '../services/schemas.js';

const Platform = z.enum(['swiggy', 'zomato', 'other']);
const StatusBody = z.object({ status: z.enum(['assigned', 'picked_up', 'en_route', 'arriving', 'delivered']) });

const CallBody = z.object({
  platform: Platform,
  language: z.string().max(20),
  transcript: z.string().min(1).max(2000),
  structured: StructuredAddressSchema.passthrough(),
  candidate_order_ids: z.array(z.string().uuid()).max(30),
});

const ConfirmBody = z.object({ call_id: z.string().uuid(), structured: StructuredAddressSchema.passthrough() });

const CorrectionBody = z.object({
  voice_transcript: z.string().min(1).max(2000),
  base_structured: StructuredAddressSchema.passthrough(),
  corrected_instructions: z.array(DirectionStepSchema).max(40),
  added_visual_clues: z.array(z.string()).max(20).default([]),
  gate_description: z.string().nullable().optional(),
  summary: z.string().max(300).optional(),
  digipin: z.string().regex(/^[2-9CFJKLMPT]{10}$/).nullable().optional(),
});

function fail(error: { message: string; code?: string } | null, what: string) {
  if (!error) return;
  console.error(`[supabase] ${what}: ${error.message}`);
  throw new HttpError(error.code === '42501' ? 403 : 400, `Could not ${what}.`);
}

export async function listOrders(req: AuthedRequest, res: Response) {
  const platform = req.query.platform ? Platform.parse(req.query.platform) : null;
  let q = req.db.from('orders').select('*').order('placed_at', { ascending: false });
  if (platform) q = q.eq('platform', platform);
  if (req.query.active === 'true') q = q.neq('status', 'delivered');
  const { data, error } = await q;
  fail(error, 'load orders');
  res.json(data);
}

export async function updateOrderStatus(req: AuthedRequest, res: Response) {
  const id = z.string().uuid().parse(req.params.id);
  const { status } = StatusBody.parse(req.body);
  const patch: Record<string, unknown> = { status };
  if (status === 'picked_up') patch.picked_up_at = new Date().toISOString();
  const { data, error } = await req.db.from('orders').update(patch).eq('id', id).select().single();
  fail(error, 'update order');
  res.json(data);
}

export async function saveCall(req: AuthedRequest, res: Response) {
  const b = CallBody.parse(req.body);
  const { data, error } = await req.db.from('call_sessions').insert({ ...b, partner_id: req.userId }).select().single();
  fail(error, 'save call');
  res.status(201).json(data);
}

/** The partner confirmed which order the caller is: store the call's directions on it. */
export async function confirmCallMatch(req: AuthedRequest, res: Response) {
  const orderId = z.string().uuid().parse(req.params.id);
  const { call_id, structured } = ConfirmBody.parse(req.body);
  const { error: e1 } = await req.db.from('orders').update({ call_directions: structured }).eq('id', orderId);
  fail(e1, 'attach call directions');
  const { data, error } = await req.db.from('call_sessions').update({ matched_order_id: orderId }).eq('id', call_id).select().single();
  fail(error, 'confirm match');
  res.json(data);
}

export async function listMemories(req: AuthedRequest, res: Response) {
  const { data, error } = await req.db.from('address_memories').select('*, corrections:address_corrections(*)').order('updated_at', { ascending: false });
  fail(error, 'load address memory');
  res.json(data);
}

/** Spoken correction → address memory, through the assignment-checked SQL function. */
export async function addCorrection(req: AuthedRequest, res: Response) {
  const orderId = z.string().uuid().parse(req.params.id);
  const b = CorrectionBody.parse(req.body);
  const { data, error } = await req.db.rpc('apply_memory_correction', {
    p_order_id: orderId,
    p_voice_transcript: b.voice_transcript,
    p_base_structured: b.base_structured,
    p_corrected_instructions: b.corrected_instructions,
    p_added_visual_clues: b.added_visual_clues,
    p_gate_description: b.gate_description ?? null,
    p_summary: b.summary ?? null,
    p_digipin: b.digipin ?? null,
  });
  fail(error, 'save correction');
  res.status(201).json(data);
}
