/**
 * Speech-to-text. Audio is sent to the LiveRoute backend, which calls Sarvam AI
 * (or Whisper). The app never claims to have transcribed audio unless a real
 * service returned a transcript.
 */
import { Platform } from 'react-native';

import { api, ApiError } from '@/services/api/client';
import { getLanguage } from '@/constants/languages';
import type { LanguageCode, TranscriptionResult } from '@/types';

export class SttUnavailableError extends ApiError {
  constructor() {
    super('Speech-to-text is not configured. Type your directions or use the clearly labelled demo transcript.', 'not-configured');
  }
}

function guessMime(uri: string): { type: string; name: string } {
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'wav':
      return { type: 'audio/wav', name: 'speech.wav' };
    case 'caf':
      return { type: 'audio/x-caf', name: 'speech.caf' };
    case 'webm':
      return { type: 'audio/webm', name: 'speech.webm' };
    case 'mp3':
      return { type: 'audio/mpeg', name: 'speech.mp3' };
    default:
      return { type: 'audio/mp4', name: 'speech.m4a' };
  }
}

export async function transcribeAudio(uri: string, language: LanguageCode, sttProvider: string | null): Promise<TranscriptionResult> {
  if (!sttProvider) throw new SttUnavailableError();
  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    const ext = blob.type.includes('webm') ? 'webm' : blob.type.includes('ogg') ? 'ogg' : blob.type.includes('wav') ? 'wav' : 'm4a';
    form.append('file', blob, `speech.${ext}`);
  } else {
    const { type, name } = guessMime(uri);
    // React Native's FormData accepts { uri, name, type } file descriptors.
    form.append('file', { uri, name, type } as unknown as Blob);
  }
  const lang = getLanguage(language);
  form.append('language', language === 'hinglish' ? 'unknown' : lang.bcp47);
  form.append('languageLabel', lang.label);

  const r = await api<{ transcript: string; languageCode: string | null; provider: 'sarvam' | 'whisper' }>(
    '/api/speech/transcribe',
    { method: 'POST', body: form },
    60000,
  );
  if (!r.transcript?.trim()) throw new ApiError('No speech was detected in the recording. Try again closer to the microphone.', 'http');
  return { transcript: r.transcript.trim(), languageCode: r.languageCode, source: r.provider };
}
