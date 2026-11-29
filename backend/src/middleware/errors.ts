import type { NextFunction, Request, Response as ExpressResponse } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const notConfigured = (what: string) => new HttpError(503, `${what} is not configured on the server.`);

/** Wrap async handlers so rejections reach the error middleware. */
export const asyncHandler =
  <T extends Request>(fn: (req: T, res: ExpressResponse, next: NextFunction) => Promise<unknown>) =>
  (req: T, res: ExpressResponse, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: ExpressResponse, _next: NextFunction) {
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Invalid request.', details: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected error';
  console.error('[error]', message);
  // Never leak upstream details (which may include keys/URLs) to clients.
  res.status(502).json({ error: 'Upstream service error. Please retry.' });
}

/** Fetch with timeout and a sanitised error message. */
export async function upstream(url: string, init: RequestInit, label: string, timeoutMs = 30000): Promise<Response> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error(`[${label}] HTTP ${res.status}: ${body.slice(0, 400)}`);
      throw new HttpError(502, `${label} request failed (${res.status}).`);
    }
    return res;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if (controller.signal.aborted) throw new HttpError(504, `${label} timed out.`);
    throw new HttpError(502, `${label} is unreachable.`);
  } finally {
    clearTimeout(t);
  }
}
