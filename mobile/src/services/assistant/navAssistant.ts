/**
 * Hands-free rider assistant. Answers questions like "Agla turn kidhar hai?"
 * strictly from the available route steps and the customer's own directions.
 * It never makes up a turn: if no instruction is available it says so.
 */
import type { DirectionStep, LanguageCode, Maneuver, RouteStep } from '@/types';
import { formatDistance } from '@/utils/format';

export type AssistantIntent = 'next_turn' | 'distance' | 'identify' | 'landmark' | 'repeat' | 'all_steps' | 'unknown';

export interface AssistantContext {
  phase: 'road' | 'last-mile' | 'arrived';
  nextRoadStep: RouteStep | null;
  metersToNextStep: number | null;
  remainingMeters: number | null;
  remainingSeconds: number | null;
  customerSteps: DirectionStep[];
  customerStepIndex: number;
  landmark: string | null;
  visualClues: string[];
  gateDescription: string | null;
  floor: string | null;
}

export interface AssistantReply {
  intent: AssistantIntent;
  text: string;
  /** Language the reply text is written in (for TTS voice selection). */
  language: LanguageCode;
}

const has = (q: string, words: string[]) => words.some((w) => q.includes(w));

export function detectIntent(question: string): AssistantIntent {
  const q = question.toLowerCase();
  if (has(q, ['repeat', 'phir se', 'dobara', 'fir se', 'again'])) return 'repeat';
  if (has(q, ['kitna door', 'kitni door', 'how far', 'distance', 'kitna time', 'how long', 'kab tak', 'eta', 'कितनी दूर', 'कितना दूर'])) return 'distance';
  if (has(q, ['gate', 'ghar kaisa', 'pehchan', 'pehchaan', 'identify', 'look like', 'kaisa dikhta', 'colour', 'color', 'clue', 'गेट', 'पहचान'])) return 'identify';
  if (has(q, ['landmark', 'mandir', 'temple', 'nishani'])) return 'landmark';
  if (has(q, ['saare', 'all steps', 'poora rasta', 'full route', 'sab directions'])) return 'all_steps';
  if (has(q, ['agla', 'agle', 'next', 'turn', 'kidhar', 'kahan', 'kaha', 'kaun sa', 'mod', 'which way', 'where', 'अगला', 'किधर', 'कहाँ', 'मोड़'])) return 'next_turn';
  return 'unknown';
}

const HI_MANEUVER: Record<Maneuver, string> = {
  left: 'बाएँ मुड़िए',
  right: 'दाएँ मुड़िए',
  straight: 'सीधे चलते रहिए',
  uturn: 'यू-टर्न लीजिए',
  arrive: 'आप मंज़िल के पास हैं',
  other: 'आगे बढ़िए',
};
const HINGLISH_MANEUVER: Record<Maneuver, string> = {
  left: 'left mudiye',
  right: 'right mudiye',
  straight: 'seedhe chalte rahiye',
  uturn: 'U-turn lijiye',
  arrive: 'aap manzil ke paas hain',
  other: 'aage badhiye',
};
const HI_ORDINAL: Record<string, string> = { first: 'पहले', second: 'दूसरे', third: 'तीसरे' };
const HI_WORDS: Record<string, string> = {
  blue: 'नीला', red: 'लाल', green: 'हरा', yellow: 'पीला', white: 'सफ़ेद', black: 'काला', orange: 'नारंगी', pink: 'गुलाबी', brown: 'भूरा', grey: 'स्लेटी',
  gate: 'गेट', door: 'दरवाज़ा', house: 'घर', wall: 'दीवार', building: 'बिल्डिंग', coloured: 'रंग का', front: 'सामने का हिस्सा',
};

function hiPhrase(english: string): string {
  return english
    .split(/\s+/)
    .map((w) => HI_WORDS[w.toLowerCase()] ?? w)
    .join(' ');
}

function hiMeters(m: number | null): string {
  if (m == null) return '';
  return m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} मीटर में ` : `${(m / 1000).toFixed(1)} किलोमीटर में `;
}

function customerStepHindi(step: DirectionStep): string {
  const ord = step.instruction.match(/\b(first|second|third)\b/i)?.[1]?.toLowerCase();
  const m = step.maneuver ?? 'other';
  if ((m === 'left' || m === 'right') && ord) return `${HI_ORDINAL[ord]} मोड़ पर ${HI_MANEUVER[m]}`;
  if (m === 'left' || m === 'right' || m === 'straight' || m === 'uturn') return HI_MANEUVER[m];
  return step.original ? `ग्राहक के शब्दों में: ${step.original}` : step.instruction;
}

function speakLang(lang: LanguageCode): 'hi' | 'hinglish' | 'en' {
  if (lang === 'hi' || lang === 'mr') return 'hi';
  if (lang === 'hinglish') return 'hinglish';
  return 'en';
}

export function answer(question: string, ctx: AssistantContext, agentLanguage: LanguageCode, lastReply?: AssistantReply | null): AssistantReply {
  const intent = detectIntent(question);
  const lang = speakLang(agentLanguage);
  const reply = (text: string): AssistantReply => ({ intent, text, language: lang === 'hinglish' ? 'hi' : lang });

  if (intent === 'repeat' && lastReply) return { ...lastReply, intent: 'repeat' };

  const clue = ctx.gateDescription ?? ctx.visualClues[0] ?? null;
  const step = ctx.customerSteps[Math.min(ctx.customerStepIndex, ctx.customerSteps.length - 1)] ?? null;

  switch (intent) {
    case 'distance': {
      if (ctx.remainingMeters == null) return reply(lang === 'hi' ? 'दूरी अभी उपलब्ध नहीं है, रूट लोड हो रहा है।' : 'Distance is not available yet — the route is still loading.');
      const mins = ctx.remainingSeconds != null ? Math.max(1, Math.round(ctx.remainingSeconds / 60)) : null;
      if (lang === 'hi') return reply(`मंज़िल ${hiMeters(ctx.remainingMeters).replace(' में ', '')} दूर है${mins ? `, लगभग ${mins} मिनट` : ''}।`);
      if (lang === 'hinglish') return reply(`Manzil ${formatDistance(ctx.remainingMeters)} door hai${mins ? `, lagbhag ${mins} minute` : ''}.`);
      return reply(`${formatDistance(ctx.remainingMeters)} to go${mins ? `, about ${mins} minutes` : ''}.`);
    }
    case 'identify': {
      if (!clue) return reply(lang === 'hi' ? 'ग्राहक ने घर की कोई पहचान नहीं बताई है।' : lang === 'hinglish' ? 'Customer ne ghar ki koi pehchaan nahi batayi hai.' : 'The customer has not described the house.');
      const floor = ctx.floor ? (lang === 'hi' ? ` ${ctx.floor}।` : ` ${ctx.floor}.`) : '';
      if (lang === 'hi') return reply(`पहचान: ${hiPhrase(clue)}।${floor}`);
      if (lang === 'hinglish') return reply(`Pehchaan: ${clue}.${floor}`);
      return reply(`Look for the ${clue.toLowerCase()}.${floor}`);
    }
    case 'landmark': {
      if (!ctx.landmark) return reply(lang === 'en' ? 'No landmark was given for this address.' : 'Is address ke liye koi landmark nahi diya gaya hai.');
      if (lang === 'hi') return reply(`लैंडमार्क: ${ctx.landmark}।`);
      if (lang === 'hinglish') return reply(`Landmark: ${ctx.landmark}.`);
      return reply(`The landmark is ${ctx.landmark}.`);
    }
    case 'all_steps': {
      if (!ctx.customerSteps.length) return reply(lang === 'en' ? 'The customer gave no step-by-step directions.' : 'Customer ne directions nahi di hain.');
      const parts = ctx.customerSteps.map((s, i) => `${i + 1}. ${lang === 'hi' ? customerStepHindi(s) : s.instruction}`);
      return reply(parts.join('. '));
    }
    case 'next_turn':
    case 'repeat':
    case 'unknown':
    default: {
      if (intent === 'unknown') {
        const help =
          lang === 'hi'
            ? 'मैं अगला मोड़, बची हुई दूरी या घर की पहचान बता सकता हूँ। पूछिए: "अगला टर्न किधर है?"'
            : lang === 'hinglish'
              ? 'Main agla turn, bachi doori ya ghar ki pehchaan bata sakta hoon. Puchiye: "Agla turn kidhar hai?"'
              : 'I can tell you the next turn, the distance left, or how to recognise the house. Try: "Where is the next turn?"';
        return reply(help);
      }
      if (ctx.phase === 'road' && ctx.nextRoadStep) {
        const s = ctx.nextRoadStep;
        if (lang === 'hi') return reply(`अगला मोड़: ${hiMeters(ctx.metersToNextStep)}${HI_MANEUVER[s.maneuver]}।`);
        if (lang === 'hinglish') return reply(`Agla turn: ${formatDistance(ctx.metersToNextStep)} mein ${HINGLISH_MANEUVER[s.maneuver]}.`);
        return reply(`In ${formatDistance(ctx.metersToNextStep)}, ${s.instruction.charAt(0).toLowerCase()}${s.instruction.slice(1)}.`);
      }
      if ((ctx.phase === 'last-mile' || ctx.phase === 'arrived') && step) {
        const tail = clue ? (lang === 'hi' ? ` पहचान: ${hiPhrase(clue)}।` : lang === 'hinglish' ? ` Pehchaan: ${clue}.` : ` Look for the ${clue.toLowerCase()}.`) : '';
        if (lang === 'hi') return reply(`ग्राहक के निर्देश: ${customerStepHindi(step)}।${tail}`);
        if (lang === 'hinglish') return reply(`Customer ke directions: ${step.original ?? step.instruction}.${tail}`);
        return reply(`Customer's direction: ${step.instruction}.${tail}`);
      }
      return reply(lang === 'en' ? 'No turn instructions are available yet.' : 'Abhi koi turn instruction available nahi hai.');
    }
  }
}
