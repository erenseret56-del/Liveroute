import 'dotenv/config';

const str = (k: string, d = '') => (process.env[k] ?? d).trim();

export const env = {
  port: Number(str('PORT', '4000')) || 4000,
  corsOrigins: str('CORS_ORIGINS', '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  sarvam: {
    key: str('SARVAM_API_KEY'),
    sttModel: str('SARVAM_STT_MODEL', 'saarika:v2.5'),
    translateModel: str('SARVAM_TRANSLATE_MODEL', 'sarvam-translate:v1'),
  },
  openai: { key: str('OPENAI_API_KEY'), whisperModel: str('WHISPER_MODEL', 'whisper-1') },
  gemini: { key: str('GEMINI_API_KEY'), model: str('GEMINI_MODEL', 'gemini-2.5-flash') },
  google: { mapsKey: str('GOOGLE_MAPS_API_KEY') },
  supabase: { url: str('SUPABASE_URL'), anonKey: str('SUPABASE_ANON_KEY') },
};

export const providers = {
  stt: env.sarvam.key ? 'sarvam' : env.openai.key ? 'whisper' : null,
  ai: env.gemini.key ? env.gemini.model : null,
  translation: env.sarvam.key ? 'sarvam' : env.gemini.key ? 'gemini' : null,
  maps: env.google.mapsKey ? 'google' : 'osm',
  database: env.supabase.url && env.supabase.anonKey ? 'supabase' : null,
} as const;
