import { env } from '../config/env.js';
import { notConfigured, upstream } from '../middleware/errors.js';
import { translateWithGemini } from './gemini.js';

export async function translate(text: string, source: string, target: string, targetLabel?: string): Promise<{ text: string; provider: string }> {
  const wantsRoman = /hinglish|roman/i.test(targetLabel ?? '');
  if (env.sarvam.key && !wantsRoman) {
    try {
      const res = await upstream(
        'https://api.sarvam.ai/translate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'api-subscription-key': env.sarvam.key },
          body: JSON.stringify({ input: text, source_language_code: source, target_language_code: target, model: env.sarvam.translateModel }),
        },
        'Sarvam Translate',
        20000,
      );
      const body = (await res.json()) as { translated_text?: string };
      if (body.translated_text) return { text: body.translated_text, provider: 'sarvam' };
    } catch (e) {
      if (!env.gemini.key) throw e;
    }
  }
  if (env.gemini.key) return { text: await translateWithGemini(text, source, targetLabel ?? target), provider: 'gemini' };
  throw notConfigured('Translation');
}
