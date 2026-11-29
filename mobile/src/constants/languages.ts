import type { Language, LanguageCode } from '@/types';

export const LANGUAGES: Language[] = [
  { code: 'hinglish', label: 'Hinglish', native: 'Hinglish', bcp47: 'hi-IN' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు', bcp47: 'te-IN' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', bcp47: 'hi-IN' },
  { code: 'en', label: 'English', native: 'English', bcp47: 'en-IN' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ', bcp47: 'kn-IN' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', bcp47: 'ta-IN' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം', bcp47: 'ml-IN' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা', bcp47: 'bn-IN' },
  { code: 'mr', label: 'Marathi', native: 'मराठी', bcp47: 'mr-IN' },
];

export function getLanguage(code: LanguageCode | string | null | undefined): Language {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[3];
}
