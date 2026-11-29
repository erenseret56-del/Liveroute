import * as Speech from 'expo-speech';

import { getLanguage } from '@/constants/languages';
import type { LanguageCode } from '@/types';

let voicesCache: Speech.Voice[] | null = null;

async function voices(): Promise<Speech.Voice[]> {
  if (voicesCache) return voicesCache;
  try {
    voicesCache = await Speech.getAvailableVoicesAsync();
  } catch {
    voicesCache = [];
  }
  return voicesCache;
}

/** True if the device reports a voice for this language (or we cannot tell). */
export async function hasVoiceFor(language: LanguageCode): Promise<boolean> {
  const list = await voices();
  if (!list.length) return true;
  const tag = getLanguage(language).bcp47.toLowerCase();
  const base = tag.split('-')[0];
  return list.some((v) => v.language?.toLowerCase().replace('_', '-').startsWith(base));
}

export interface SpeakOptions {
  language?: LanguageCode;
  rate?: number;
  onDone?: () => void;
}

export function speak(text: string, { language = 'en', rate = 1, onDone }: SpeakOptions = {}) {
  Speech.stop();
  Speech.speak(text, {
    language: getLanguage(language).bcp47,
    rate,
    pitch: 1,
    onDone,
    onStopped: onDone,
    onError: onDone,
  });
}

export function stopSpeaking() {
  Speech.stop();
}

export function isSpeaking() {
  return Speech.isSpeakingAsync();
}
