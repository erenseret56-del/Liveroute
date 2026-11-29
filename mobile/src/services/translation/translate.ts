/**
 * Translation between customer and agent languages.
 * Backend (Sarvam Translate, or Gemini) when configured. Without it, only the
 * clearly-labelled demo phrasebook is available — arbitrary text is NOT faked.
 */
import { api, ApiError } from '@/services/api/client';
import { getLanguage } from '@/constants/languages';
import { DEMO_PHRASEBOOK } from '@/data/demo';
import type { LanguageCode, TranslationResult } from '@/types';

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/[.?!।]+$/, '').toLowerCase();

export function phrasebookLookup(text: string, from: LanguageCode, to: LanguageCode): string | null {
  const n = norm(text);
  for (const entry of DEMO_PHRASEBOOK) {
    const src = entry[from];
    if (src && norm(src) === n && entry[to]) return entry[to]!;
  }
  return null;
}

export function phrasebookFor(lang: LanguageCode): string[] {
  return DEMO_PHRASEBOOK.map((e) => e[lang]).filter((x): x is string => !!x);
}

export async function translateText(
  text: string,
  from: LanguageCode,
  to: LanguageCode,
  provider: string | null,
): Promise<TranslationResult> {
  if (from === to) return { text, source: 'manual', provider: 'Same language' };
  if (provider) {
    try {
      const r = await api<{ text: string; provider: string }>('/api/translate', {
        method: 'POST',
        body: JSON.stringify({
          text,
          source: from === 'hinglish' ? 'hi-IN' : getLanguage(from).bcp47,
          target: getLanguage(to).bcp47,
          targetLabel: to === 'hinglish' ? 'Hinglish (romanised Hindi)' : getLanguage(to).label,
        }),
      });
      return { text: r.text, source: r.provider === 'gemini' ? 'gemini' : 'sarvam', provider: r.provider };
    } catch (e) {
      const demo = phrasebookLookup(text, from, to);
      if (demo) return { text: demo, source: 'demo', provider: 'Demo phrasebook (service error)' };
      throw e;
    }
  }
  const demo = phrasebookLookup(text, from, to);
  if (demo) return { text: demo, source: 'demo', provider: 'Demo phrasebook' };
  throw new ApiError(
    'Live translation is not configured. Connect the backend with a Sarvam or Gemini key, or pick one of the demo phrases.',
    'not-configured',
  );
}
