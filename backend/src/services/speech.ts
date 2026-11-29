/** Speech-to-text via Sarvam AI (preferred for Indian languages) or OpenAI Whisper. */
import { env } from '../config/env.js';
import { notConfigured, upstream } from '../middleware/errors.js';

export interface SttResult {
  transcript: string;
  languageCode: string | null;
  provider: 'sarvam' | 'whisper';
}

export async function transcribe(file: { buffer: Buffer; mimetype: string; originalname: string }, language: string): Promise<SttResult> {
  const blob = new Blob([new Uint8Array(file.buffer)], { type: file.mimetype || 'audio/mp4' });

  if (env.sarvam.key) {
    const form = new FormData();
    form.append('file', blob, file.originalname || 'speech.m4a');
    form.append('model', env.sarvam.sttModel);
    form.append('language_code', language || 'unknown');
    const res = await upstream('https://api.sarvam.ai/speech-to-text', { method: 'POST', headers: { 'api-subscription-key': env.sarvam.key }, body: form }, 'Sarvam STT', 60000);
    const body = (await res.json()) as { transcript?: string; language_code?: string | null };
    return { transcript: (body.transcript ?? '').trim(), languageCode: body.language_code ?? null, provider: 'sarvam' };
  }

  if (env.openai.key) {
    const form = new FormData();
    form.append('file', blob, file.originalname || 'speech.m4a');
    form.append('model', env.openai.whisperModel);
    const iso = language && language !== 'unknown' ? language.split('-')[0] : '';
    if (iso) form.append('language', iso);
    const res = await upstream('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${env.openai.key}` }, body: form }, 'Whisper', 60000);
    const body = (await res.json()) as { text?: string };
    return { transcript: (body.text ?? '').trim(), languageCode: iso || null, provider: 'whisper' };
  }

  throw notConfigured('Speech-to-text');
}
