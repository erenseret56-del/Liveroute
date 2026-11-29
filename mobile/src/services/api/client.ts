import { config, OFFLINE_STATUS, type ServiceStatus } from '@/services/config';

export class ApiError extends Error {
  constructor(
    message: string,
    public kind: 'network' | 'timeout' | 'http' | 'not-configured' | 'parse',
    public status?: number,
  ) {
    super(message);
  }
}

export function describeError(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.kind) {
      case 'network':
        return 'Network unavailable. Check your connection and try again.';
      case 'timeout':
        return 'The service took too long to respond. Please retry.';
      case 'not-configured':
        return e.message;
      default:
        return e.message;
    }
  }
  if (e instanceof Error) return e.message;
  return 'Something went wrong.';
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = config.requestTimeoutMs,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e) {
    if (controller.signal.aborted) throw new ApiError('Request timed out.', 'timeout');
    throw new ApiError(e instanceof Error ? e.message : 'Network error', 'network');
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson<T>(url: string, init: RequestInit = {}, timeoutMs?: number): Promise<T> {
  const res = await fetchWithTimeout(url, init, timeoutMs);
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    if (!res.ok) throw new ApiError(`Request failed (${res.status}).`, 'http', res.status);
    throw new ApiError('Unexpected response from server.', 'parse', res.status);
  }
  if (!res.ok) {
    const msg =
      (body && typeof body === 'object' && 'error' in body && typeof (body as { error: unknown }).error === 'string'
        ? (body as { error: string }).error
        : null) ?? `Request failed (${res.status}).`;
    throw new ApiError(msg, 'http', res.status);
  }
  return body as T;
}

/** Call the LiveRoute backend. Throws `not-configured` when no backend URL is set. */
export async function api<T>(path: string, init: RequestInit = {}, timeoutMs?: number): Promise<T> {
  if (!config.apiUrl) throw new ApiError('Backend not configured.', 'not-configured');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body && !(init.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  return fetchJson<T>(`${config.apiUrl}${path}`, { ...init, headers: { ...headers, ...(init.headers as object) } }, timeoutMs);
}

let cachedStatus: ServiceStatus | null = null;
let inflight: Promise<ServiceStatus> | null = null;

export async function getServiceStatus(force = false): Promise<ServiceStatus> {
  if (!config.apiUrl) return { ...OFFLINE_STATUS, checkedAt: new Date().toISOString() };
  if (cachedStatus && !force && Date.now() - new Date(cachedStatus.checkedAt).getTime() < 60_000) return cachedStatus;
  if (inflight && !force) return inflight;
  inflight = (async () => {
    try {
      const s = await api<Omit<ServiceStatus, 'backend' | 'checkedAt'>>('/api/health', {}, 6000);
      cachedStatus = { ...s, backend: true, checkedAt: new Date().toISOString() };
    } catch (e) {
      cachedStatus = { ...OFFLINE_STATUS, checkedAt: new Date().toISOString(), error: describeError(e) };
    }
    inflight = null;
    return cachedStatus;
  })();
  return inflight;
}

export function peekServiceStatus(): ServiceStatus | null {
  return cachedStatus;
}
