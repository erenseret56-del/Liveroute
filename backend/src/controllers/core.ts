import type { Request, Response } from 'express';

import { providers } from '../config/env.js';
import { HttpError } from '../middleware/errors.js';
import { extractAddress, proposeCorrection, rankCandidates } from '../services/gemini.js';
import { reverse, route, searchPlaces } from '../services/maps.js';
import { CorrectionBody, ExtractBody, LatLngSchema, MatchBody, PlacesBody, RouteBody, TranslateBody } from '../services/schemas.js';
import { transcribe } from '../services/speech.js';
import { translate } from '../services/translation.js';

/** Which integrations are configured — never returns key values. */
export function health(_req: Request, res: Response) {
  res.json({ ok: true, ...providers });
}

export async function speechTranscribe(req: Request, res: Response) {
  const file = req.file;
  if (!file) throw new HttpError(400, 'Attach an audio file in the "file" field.');
  if (file.size < 1200) throw new HttpError(422, 'The recording is too short. Please speak for at least a second.');
  const language = typeof req.body?.language === 'string' ? req.body.language.slice(0, 10) : 'unknown';
  res.json(await transcribe(file, language));
}

export async function aiExtract(req: Request, res: Response) {
  const { transcript, language } = ExtractBody.parse(req.body);
  res.json(await extractAddress(transcript, language));
}

export async function aiCorrection(req: Request, res: Response) {
  const { previous, transcript } = CorrectionBody.parse(req.body);
  res.json(await proposeCorrection(previous, transcript));
}

/** Rank the partner's active orders against the caller's spoken directions. */
export async function aiMatch(req: Request, res: Response) {
  const { spoken, candidates } = MatchBody.parse(req.body);
  const r = await rankCandidates(spoken, candidates);
  const ids = new Set(candidates.map((c) => c.orderId));
  res.json({ rankings: r.rankings.filter((x) => ids.has(x.orderId)) });
}

export async function translateText(req: Request, res: Response) {
  const { text, source, target, targetLabel } = TranslateBody.parse(req.body);
  res.json(await translate(text, source, target, targetLabel));
}

export async function mapsRoute(req: Request, res: Response) {
  const { from, to } = RouteBody.parse(req.body);
  res.json(await route(from, to));
}

export async function mapsPlaces(req: Request, res: Response) {
  const { query, near } = PlacesBody.parse(req.body);
  res.json(await searchPlaces(query, near));
}

export async function mapsReverse(req: Request, res: Response) {
  res.json(await reverse(LatLngSchema.parse(req.body)));
}
