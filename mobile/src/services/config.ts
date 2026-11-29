/**
 * Runtime configuration. Only PUBLIC values live in the app — every secret key
 * (Gemini, Sarvam, Google Maps server key, Supabase service role) stays on the backend.
 */
const raw = process.env.EXPO_PUBLIC_API_URL?.trim();

export const config = {
  /** LiveRoute backend base URL, e.g. http://192.168.1.20:4000 */
  apiUrl: raw ? raw.replace(/\/+$/, '') : null,
  requestTimeoutMs: 20000,
  /** Public OpenStreetMap services used when the backend is not configured. */
  osm: {
    routingUrl: 'https://router.project-osrm.org',
    geocodeUrl: 'https://photon.komoot.io',
  },
};

export type ServiceKey = 'backend' | 'stt' | 'ai' | 'translation' | 'maps' | 'database';

export interface ServiceStatus {
  backend: boolean;
  stt: string | null; // provider name, null if not configured
  ai: string | null;
  translation: string | null;
  maps: string; // 'google' | 'osm'
  database: string | null;
  checkedAt: string;
  error?: string;
}

export const OFFLINE_STATUS: ServiceStatus = {
  backend: false,
  stt: null,
  ai: null,
  translation: null,
  maps: 'osm',
  database: null,
  checkedAt: new Date(0).toISOString(),
};
