/**
 * DEMONSTRATION DATA
 * Everything in this file is sample data for hackathon demos. Records created
 * from it carry `isDemo: true` and are badged "Demo" in the UI. Coordinates are
 * real points in Jayanagar, Bengaluru so that routes come from a real routing service.
 */
import { parseAddressLocally } from '@/services/ai/localParser';
import { encodeDigipin } from '@/services/digipin/digipin';
import type { AddressCorrection, Delivery, LanguageCode, LatLng, SavedAddress, StructuredAddress, UserProfile } from '@/types';

export const DEMO_CUSTOMER: UserProfile = { name: 'Ananya Rao', phone: '+91 98450 12345', email: 'ananya.rao@example.com' };
export const DEMO_AGENT: UserProfile = { name: 'Ravi Kumar', phone: '+91 99001 54321', email: 'ravi.kumar@example.com' };

/** Starting point for demo rides (agent pickup hub). */
export const DEMO_HUB = {
  name: 'LiveRoute Hub · Jayanagar 4th Block',
  coordinate: { latitude: 12.92985, longitude: 77.58275 } as LatLng,
};

/** Fallback map centre when location permission is unavailable. */
export const DEMO_AREA_CENTER: LatLng = { latitude: 12.9213, longitude: 77.5899 };

/** Sample spoken addresses — used ONLY when the user taps "Use demo transcript". */
export const DEMO_TRANSCRIPTS: Record<LanguageCode, string> = {
  hinglish: 'Shiv mandir wali galli, ek left, phir seedha, neeli gate wala ghar.',
  te: 'శివాలయం వీధిలోకి రండి, మొదటి ఎడమ వైపు తిరగండి, తర్వాత నేరుగా రండి, నీలి గేటు ఉన్న ఇల్లు.',
  hi: 'शिव मंदिर वाली गली में आइए, पहले बाएं मुड़िए, फिर सीधे आइए, नीले गेट वाला घर।',
  en: 'Come to the Shiv temple lane, take the first left, then go straight, the house with the blue gate.',
  kn: 'ಶಿವ ದೇವಸ್ಥಾನದ ರಸ್ತೆಗೆ ಬನ್ನಿ, ಮೊದಲ ಎಡಕ್ಕೆ ತಿರುಗಿ, ನಂತರ ನೇರವಾಗಿ ಬನ್ನಿ, ನೀಲಿ ಗೇಟ್ ಇರುವ ಮನೆ.',
  ta: 'சிவன் கோயில் தெருவுக்கு வாருங்கள், முதல் இடது பக்கம் திரும்புங்கள், பிறகு நேராக வாருங்கள், நீல கேட் உள்ள வீடு.',
  ml: 'ശിവക്ഷേത്രത്തിന്റെ വഴിയിലേക്ക് വരൂ, ആദ്യത്തെ ഇടത്തേക്ക് തിരിയൂ, പിന്നെ നേരെ വരൂ, നീല ഗേറ്റുള്ള വീട്.',
  bn: 'শিব মন্দিরের গলিতে আসুন, প্রথম বাঁদিকে ঘুরুন, তারপর সোজা আসুন, নীল গেটওয়ালা বাড়ি।',
  mr: 'शिव मंदिराच्या गल्लीत या, पहिल्या डावीकडे वळा, मग सरळ या, निळ्या गेटचं घर.',
};

/** Sample agent correction for Demo 3. */
export const DEMO_CORRECTION =
  'The blue gate is actually behind the dairy shop. Use the second entrance, the front gate stays locked.';

/** Demo phrasebook: used for translation ONLY when no translation API is configured. */
export const DEMO_PHRASEBOOK: Partial<Record<LanguageCode, string>>[] = [
  {
    te: 'నేను శివాలయం దగ్గర ఉన్నాను, నీలి గేటు ఉన్న ఇల్లు నాది.',
    hi: 'मैं शिव मंदिर के पास हूँ, नीले गेट वाला घर मेरा है।',
    en: 'I am near the Shiv temple; the house with the blue gate is mine.',
    kn: 'ನಾನು ಶಿವ ದೇವಸ್ಥಾನದ ಹತ್ತಿರ ಇದ್ದೇನೆ, ನೀಲಿ ಗೇಟ್ ಇರುವ ಮನೆ ನನ್ನದು.',
    hinglish: 'Main Shiv mandir ke paas hoon, neele gate wala ghar mera hai.',
  },
  {
    hi: 'मैं मंदिर के पास पहुँच गया हूँ, अब किधर आना है?',
    te: 'నేను గుడి దగ్గరికి చేరుకున్నాను, ఇప్పుడు ఎటు రావాలి?',
    en: 'I have reached the temple. Which way should I come now?',
    kn: 'ನಾನು ದೇವಸ್ಥಾನದ ಹತ್ತಿರ ಬಂದಿದ್ದೇನೆ, ಈಗ ಯಾವ ಕಡೆ ಬರಬೇಕು?',
    hinglish: 'Main mandir ke paas pahunch gaya hoon, ab kidhar aana hai?',
  },
  {
    te: 'మొదటి ఎడమ వైపు తిరిగి, నేరుగా రండి. గేటు కుడి వైపు ఉంటుంది.',
    hi: 'पहले बाएँ मुड़कर सीधे आइए। गेट दाईं ओर होगा।',
    en: 'Take the first left and come straight. The gate will be on the right.',
    kn: 'ಮೊದಲ ಎಡಕ್ಕೆ ತಿರುಗಿ ನೇರವಾಗಿ ಬನ್ನಿ. ಗೇಟ್ ಬಲಭಾಗದಲ್ಲಿದೆ.',
    hinglish: 'Pehle left mudkar seedhe aaiye. Gate right side mein hoga.',
  },
  {
    kn: 'ನಾನು ಗೇಟ್ ಹತ್ತಿರ ಕಾಯುತ್ತಿದ್ದೇನೆ.',
    te: 'నేను గేటు దగ్గర ఎదురు చూస్తున్నాను.',
    hi: 'मैं गेट के पास इंतज़ार कर रहा हूँ।',
    en: 'I am waiting near the gate.',
  },
  {
    hi: 'दो मिनट में पहुँच रहा हूँ।',
    te: 'రెండు నిమిషాల్లో వస్తున్నాను.',
    kn: 'ಎರಡು ನಿಮಿಷದಲ್ಲಿ ಬರುತ್ತಿದ್ದೇನೆ.',
    en: 'I will be there in two minutes.',
    hinglish: 'Do minute mein pahunch raha hoon.',
  },
];

function demoStructured(transcript: string, language: string): StructuredAddress {
  return { ...parseAddressLocally(transcript, language), source: 'demo' };
}

const HOME_COORD: LatLng = { latitude: 12.91846, longitude: 77.59372 };
const WORK_COORD: LatLng = { latitude: 12.93489, longitude: 77.61894 };

export function buildDemoState(): { addresses: SavedAddress[]; deliveries: Delivery[]; corrections: AddressCorrection[] } {
  const now = Date.now();
  const iso = (minsAgo: number) => new Date(now - minsAgo * 60000).toISOString();

  const home: SavedAddress = {
    id: 'demo-home',
    label: 'Home',
    kind: 'home',
    areaLine: 'Jayanagar 9th Block, Bengaluru',
    coordinate: HOME_COORD,
    locationVerified: true,
    gpsAccuracyMeters: 8,
    structured: demoStructured(DEMO_TRANSCRIPTS.hinglish, 'hinglish'),
    landmarkMatches: [{ landmark: 'Shiv Mandir', status: 'demo' }],
    digipin: encodeDigipin(HOME_COORD),
    isDefault: true,
    isDemo: true,
    version: 1,
    createdAt: iso(60 * 24 * 6),
    updatedAt: iso(60 * 24 * 6),
  };

  const workStructured = demoStructured(
    'Opposite the BDA complex, second right after the Iyengar bakery, house number 42, third floor, white gate.',
    'en',
  );
  const work: SavedAddress = {
    id: 'demo-work',
    label: 'Work',
    kind: 'work',
    areaLine: 'Koramangala 6th Block, Bengaluru',
    coordinate: WORK_COORD,
    locationVerified: true,
    gpsAccuracyMeters: 12,
    structured: workStructured,
    landmarkMatches: workStructured.landmarks.map((l) => ({ landmark: l, status: 'demo' as const })),
    digipin: encodeDigipin(WORK_COORD),
    isDefault: false,
    isDemo: true,
    version: 1,
    createdAt: iso(60 * 24 * 20),
    updatedAt: iso(60 * 24 * 20),
  };

  const base = {
    customerName: DEMO_CUSTOMER.name,
    customerPhone: DEMO_CUSTOMER.phone,
    agentName: DEMO_AGENT.name,
    agentPhone: DEMO_AGENT.phone,
    pickup: DEMO_HUB,
    customerSharingLocation: false,
    customerLocation: null,
    isDemo: true,
  };

  const deliveries: Delivery[] = [
    {
      ...base,
      id: 'demo-d1',
      orderId: 'LR-482913',
      addressId: home.id,
      customerLanguage: 'te',
      itemsSummary: 'Groceries · 6 items',
      status: 'assigned',
      agentPosition: null,
      remainingMeters: null,
      etaMinutes: null,
      earnings: 48,
      createdAt: iso(14),
      assignedAt: iso(9),
      pickedUpAt: null,
      deliveredAt: null,
    },
    {
      ...base,
      id: 'demo-d2',
      orderId: 'LR-480577',
      addressId: work.id,
      customerLanguage: 'en',
      itemsSummary: 'Electronics · 1 item',
      status: 'delivered',
      agentPosition: null,
      remainingMeters: 0,
      etaMinutes: 0,
      earnings: 62,
      createdAt: iso(260),
      assignedAt: iso(250),
      pickedUpAt: iso(235),
      deliveredAt: iso(212),
    },
    {
      ...base,
      id: 'demo-d3',
      orderId: 'LR-479104',
      addressId: home.id,
      customerLanguage: 'te',
      itemsSummary: 'Pharmacy · 2 items',
      status: 'delivered',
      agentPosition: null,
      remainingMeters: 0,
      etaMinutes: 0,
      earnings: 41,
      createdAt: iso(410),
      assignedAt: iso(400),
      pickedUpAt: iso(388),
      deliveredAt: iso(366),
    },
  ];

  return { addresses: [home, work], deliveries, corrections: [] };
}
