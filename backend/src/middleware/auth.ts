/**
 * Supabase auth. The client sends its Supabase access token; we verify it and build a
 * per-request Supabase client that carries the same JWT, so Postgres Row Level
 * Security decides what the caller can see. No service-role key is used for user data.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { NextFunction, Request, Response } from 'express';

import { env } from '../config/env.js';
import { HttpError, notConfigured } from './errors.js';

export interface AuthedRequest extends Request {
  userId: string;
  db: SupabaseClient;
}

export async function requireUser(req: Request, _res: Response, next: NextFunction) {
  try {
    if (!env.supabase.url || !env.supabase.anonKey) throw notConfigured('Supabase');
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new HttpError(401, 'Sign in required.');
    const db = createClient(env.supabase.url, env.supabase.anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) throw new HttpError(401, 'Session expired. Please sign in again.');
    (req as AuthedRequest).userId = data.user.id;
    (req as AuthedRequest).db = db;
    next();
  } catch (e) {
    next(e);
  }
}
