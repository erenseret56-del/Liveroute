/**
 * DEMONSTRATION DATA — the "demo platform adapter".
 * LiveRoute has no access to Swiggy/Zomato order data without an authorised partner
 * integration. For the hackathon, these sample orders stand in for that integration.
 * Every record carries `isDemo: true` and is badged "Demo" in the UI. Coordinates are
 * real points in south Bengaluru so routes come from a real routing service.
 */
import { parseAddressLocally } from '@/services/ai/localParser';
import { encodeDigipin } from '@/services/digipin/digipin';
import { addressKey } from '@/services/memory/addressKey';
import type { ActiveOrder, AddressCorrection, AddressMemory, CallSession, LanguageCode, LatLng, PlatformId, UserProfile } from '@/types';

export const DEMO_AGENT: UserProfile = { name: 'Ravi Kumar', phone: '+91 99001 54321', email: 'ravi.kumar@example.com' };

/** Demo starting point for rides when GPS isn't used. */
export const DEMO_HUB = {
  name: 'Restaurant cluster · Jayanagar 4th Block',
  coordinate: { latitude: 12.92985, longitude: 77.58275 } as LatLng,
};

export const DEMO_AREA_CENTER: LatLng = { latitude: 12.9213, longitude: 77.5899 };

/** Simulated customer calls — used ONLY when the partner taps a demo call. */
export interface DemoCall {
  id: string;
  platform: PlatformId;
  title: string;
  language: LanguageCode;
  transcript: string;
}

export const DEMO_CALLS: DemoCall[] = [
  {
    id: 'call-medical',
    platform: 'swiggy',
    title: 'Hinglish · medical shop, blue gate',
    language: 'hinglish',
    transcript: 'Medical shop ke paas aao, wahan se left lena, phir blue gate wala apartment.',
  },
  {
    id: 'call-temple',
    platform: 'swiggy',
    title: 'Telugu · Shiv temple lane',
    language: 'te',
    transcript: 'శివాలయం వీధిలోకి రండి, మొదటి ఎడమ వైపు తిరగండి, తర్వాత నేరుగా రండి, నీలి గేటు ఉన్న ఇల్లు.',
  },
  {
    id: 'call-ganesha',
    platform: 'swiggy',
    title: 'English · Ganesha temple, green gate',
    language: 'en',
    transcript: 'Come to the Ganesha temple on 4th Main, take the right, it is the house with the green gate.',
  },
  {
    id: 'call-bda',
    platform: 'zomato',
    title: 'English · BDA complex, white gate',
    language: 'en',
    transcript: 'Opposite the BDA complex, second right after the Iyengar bakery, white gate, third floor.',
  },
  {
    id: 'call-medical-z',
    platform: 'zomato',
    title: 'Hinglish · medical shop, blue gate',
    language: 'hinglish',
    transcript: 'Medical shop ke paas aao, wahan se left lena, phir blue gate wala apartment.',
  },
  {
    id: 'call-pattalamma',
    platform: 'other',
    title: 'Hinglish · Pattalamma temple, yellow house',
    language: 'hinglish',
    transcript: 'Pattalamma temple ke saamne wali galli, seedha aao, peela ghar, ground floor.',
  },
];

export const DEMO_CORRECTION =
  'The blue gate is actually behind the dairy shop. Use the second entrance, the front gate stays locked.';

/** Demo phrasebook: translation ONLY when no translation API is configured. */
export const DEMO_PHRASEBOOK: Partial<Record<LanguageCode, string>>[] = [
  {
    hi: 'मैं मंदिर के पास पहुँच गया हूँ, अब किधर आना है?',
    te: 'నేను గుడి దగ్గరికి చేరుకున్నాను, ఇప్పుడు ఎటు రావాలి?',
    kn: 'ನಾನು ದೇವಸ್ಥಾನದ ಹತ್ತಿರ ಬಂದಿದ್ದೇನೆ, ಈಗ ಯಾವ ಕಡೆ ಬರಬೇಕು?',
    en: 'I have reached the temple. Which way should I come now?',
    hinglish: 'Main mandir ke paas pahunch gaya hoon, ab kidhar aana hai?',
  },
  {
    hi: 'दो मिनट में पहुँच रहा हूँ।',
    te: 'రెండు నిమిషాల్లో వస్తున్నాను.',
    kn: 'ಎರಡು ನಿಮಿಷದಲ್ಲಿ ಬರುತ್ತಿದ್ದೇನೆ.',
    en: 'I will be there in two minutes.',
    hinglish: 'Do minute mein pahunch raha hoon.',
  },
  {
    hi: 'गेट का रंग क्या है?',
    te: 'గేటు రంగు ఏమిటి?',
    kn: 'ಗೇಟ್ ಬಣ್ಣ ಯಾವುದು?',
    en: 'What colour is the gate?',
    hinglish: 'Gate ka rang kya hai?',
  },
  {
    te: 'నేను శివాలయం దగ్గర ఉన్నాను, నీలి గేటు ఉన్న ఇల్లు నాది.',
    hi: 'मैं शिव मंदिर के पास हूँ, नीले गेट वाला घर मेरा है।',
    en: 'I am near the Shiv temple; the house with the blue gate is mine.',
    kn: 'ನಾನು ಶಿವ ದೇವಸ್ಥಾನದ ಹತ್ತಿರ ಇದ್ದೇನೆ, ನೀಲಿ ಗೇಟ್ ಇರುವ ಮನೆ ನನ್ನದು.',
    hinglish: 'Main Shiv mandir ke paas hoon, neele gate wala ghar mera hai.',
  },
  {
    kn: 'ನಾನು ಗೇಟ್ ಹತ್ತಿರ ಕಾಯುತ್ತಿದ್ದೇನೆ.',
    te: 'నేను గేటు దగ్గర ఎదురు చూస్తున్నాను.',
    hi: 'मैं गेट के पास इंतज़ार कर रहा हूँ।',
    en: 'I am waiting near the gate.',
  },
];

interface OrderSeed {
  id: string;
  platform: PlatformId;
  orderCode: string;
  customerRef: string;
  customerLanguage: LanguageCode;
  addressText: string;
  locality: string;
  coordinate: LatLng;
  landmarks: string[];
  instructions: string;
  itemsSummary: string;
  earnings: number;
  pickupName: string;
  status?: ActiveOrder['status'];
  minsAgo: number;
}

const SEEDS: OrderSeed[] = [
  // ---- Swiggy ----
  {
    id: 'sw-48213', platform: 'swiggy', orderCode: '#48213', customerRef: 'Priya S. · ••21', customerLanguage: 'kn',
    addressText: 'Flat 3B, Lakshmi Residency, 11th Main Road, Jayanagar 4th T Block', locality: 'Jayanagar 4th T Block',
    coordinate: { latitude: 12.92592, longitude: 77.59512 }, landmarks: ['Apollo Pharmacy'],
    instructions: 'Lane next to the pharmacy. Blue gate, 3rd floor.', itemsSummary: 'Meghana Foods · 2 items', earnings: 46, pickupName: 'Meghana Foods, Jayanagar', minsAgo: 12,
  },
  {
    id: 'sw-48240', platform: 'swiggy', orderCode: '#48240', customerRef: 'Arjun K. · ••58', customerLanguage: 'hinglish',
    addressText: '27, Sai Medicals Building, 27th Cross, Banashankari 2nd Stage', locality: 'Banashankari 2nd Stage',
    coordinate: { latitude: 12.92483, longitude: 77.56688 }, landmarks: ['Sai Medicals', 'Bus stop'],
    instructions: 'Opposite the medical store, take right from the bus stop. Red gate.', itemsSummary: 'Instamart · 9 items', earnings: 52, pickupName: 'Instamart, Banashankari', minsAgo: 9,
  },
  {
    id: 'sw-48227', platform: 'swiggy', orderCode: '#48227', customerRef: 'Ananya R. · ••45', customerLanguage: 'te',
    addressText: 'No. 42, 9th Cross, Jayanagar 9th Block', locality: 'Jayanagar 9th Block',
    coordinate: { latitude: 12.91846, longitude: 77.59372 }, landmarks: [],
    instructions: 'Call on arrival.', itemsSummary: 'Truffles · 3 items', earnings: 48, pickupName: 'Truffles, Jayanagar', minsAgo: 15,
  },
  {
    id: 'sw-48255', platform: 'swiggy', orderCode: '#48255', customerRef: 'Farhan M. · ••09', customerLanguage: 'en',
    addressText: 'House 18, 4th Main, Jayanagar 1st Block', locality: 'Jayanagar 1st Block',
    coordinate: { latitude: 12.94049, longitude: 77.58363 }, landmarks: ['Ganesha Temple'],
    instructions: 'Green gate, ground floor.', itemsSummary: 'Vidyarthi Bhavan · 4 items', earnings: 41, pickupName: 'Vidyarthi Bhavan, Basavanagudi', minsAgo: 6,
  },
  // ---- Zomato ----
  {
    id: 'zo-77120', platform: 'zomato', orderCode: 'ZO-77120', customerRef: 'Kavya N. · ••77', customerLanguage: 'kn',
    addressText: 'Flat 204, Green Glen Apartments, 5th Main, JP Nagar 2nd Phase', locality: 'JP Nagar 2nd Phase',
    coordinate: { latitude: 12.91213, longitude: 77.58844 }, landmarks: ['Wellness Medical'],
    instructions: 'Near Wellness Medical, turn left, blue gate apartment.', itemsSummary: 'Empire · 3 items', earnings: 55, pickupName: 'Empire Restaurant, JP Nagar', minsAgo: 11,
  },
  {
    id: 'zo-77134', platform: 'zomato', orderCode: 'ZO-77134', customerRef: 'Rahul D. · ••12', customerLanguage: 'hi',
    addressText: 'No. 7, Vinayaka Layout, BTM 2nd Stage', locality: 'BTM 2nd Stage',
    coordinate: { latitude: 12.91661, longitude: 77.61012 }, landmarks: ['Vinayaka Temple'],
    instructions: 'Behind the Vinayaka temple, white gate.', itemsSummary: 'Blinkit · 6 items', earnings: 44, pickupName: 'Blinkit store, BTM', minsAgo: 7,
  },
  {
    id: 'zo-77141', platform: 'zomato', orderCode: 'ZO-77141', customerRef: 'Meera P. · ••30', customerLanguage: 'en',
    addressText: '42, 6th Block, Koramangala', locality: 'Koramangala 6th Block',
    coordinate: { latitude: 12.93489, longitude: 77.61894 }, landmarks: ['BDA Complex', 'Iyengar Bakery'],
    instructions: 'Opposite BDA complex, white gate, 3rd floor.', itemsSummary: 'Truffles · 2 items', earnings: 58, pickupName: 'Truffles, Koramangala', minsAgo: 14,
  },
  // ---- Other ----
  {
    id: 'ot-5102', platform: 'other', orderCode: 'OT-5102', customerRef: 'Sharada V. · ••64', customerLanguage: 'kn',
    addressText: '12, Pattalamma Temple Street, Basavanagudi', locality: 'Basavanagudi',
    coordinate: { latitude: 12.94187, longitude: 77.57482 }, landmarks: ['Pattalamma Temple'],
    instructions: 'Yellow house, ground floor.', itemsSummary: 'Courier · 1 parcel', earnings: 38, pickupName: 'Courier hub, Basavanagudi', minsAgo: 20,
  },
  {
    id: 'ot-5115', platform: 'other', orderCode: 'OT-5115', customerRef: 'Imran A. · ••83', customerLanguage: 'hinglish',
    addressText: '5, MedPlus Lane, Jayanagar 3rd Block', locality: 'Jayanagar 3rd Block',
    coordinate: { latitude: 12.93222, longitude: 77.58534 }, landmarks: ['MedPlus'],
    instructions: 'Medical shop corner, then left. Blue gate apartment.', itemsSummary: 'Pharmacy · 2 items', earnings: 35, pickupName: 'MedPlus, Jayanagar', minsAgo: 8,
  },
  // ---- Delivery history ----
  {
    id: 'sw-47990', platform: 'swiggy', orderCode: '#47990', customerRef: 'Nikhil T. · ••02', customerLanguage: 'en',
    addressText: '19, 30th Cross, Jayanagar 4th Block', locality: 'Jayanagar 4th Block',
    coordinate: { latitude: 12.92531, longitude: 77.58389 }, landmarks: ['Cool Joint'],
    instructions: 'Ring twice.', itemsSummary: 'Cool Joint · 2 items', earnings: 39, pickupName: 'Cool Joint, Jayanagar', status: 'delivered', minsAgo: 180,
  },
  {
    id: 'zo-76955', platform: 'zomato', orderCode: 'ZO-76955', customerRef: 'Divya H. · ••88', customerLanguage: 'ta',
    addressText: '8, 2nd Main, JP Nagar 1st Phase', locality: 'JP Nagar 1st Phase',
    coordinate: { latitude: 12.91055, longitude: 77.58637 }, landmarks: [],
    instructions: 'Second floor.', itemsSummary: 'Brahmin’s Coffee Bar · 1 item', earnings: 33, pickupName: 'Brahmin’s Coffee Bar', status: 'delivered', minsAgo: 260,
  },
];

export function buildDemoState(): {
  orders: ActiveOrder[];
  memories: AddressMemory[];
  corrections: AddressCorrection[];
  calls: CallSession[];
} {
  const now = Date.now();
  const iso = (minsAgo: number) => new Date(now - minsAgo * 60000).toISOString();

  const orders: ActiveOrder[] = SEEDS.map((s) => {
    const delivered = s.status === 'delivered';
    return {
      id: s.id,
      platform: s.platform,
      orderCode: s.orderCode,
      customerRef: s.customerRef,
      customerLanguage: s.customerLanguage,
      addressText: s.addressText,
      locality: s.locality,
      coordinate: s.coordinate,
      landmarks: s.landmarks,
      instructions: s.instructions,
      itemsSummary: s.itemsSummary,
      status: s.status ?? 'picked_up',
      earnings: s.earnings,
      pickup: { name: s.pickupName, coordinate: DEMO_HUB.coordinate },
      placedAt: iso(s.minsAgo + 20),
      pickedUpAt: iso(s.minsAgo),
      deliveredAt: delivered ? iso(s.minsAgo - 18) : null,
      callDirections: null,
      agentPosition: null,
      remainingMeters: delivered ? 0 : null,
      isDemo: true,
    };
  });

  // Doorstep knowledge learned on an earlier delivery to Ananya's address.
  const home = orders.find((o) => o.id === 'sw-48227')!;
  const learned = parseAddressLocally(
    'శివాలయం వీధిలోకి రండి, మొదటి ఎడమ వైపు తిరగండి, తర్వాత నేరుగా రండి, నీలి గేటు ఉన్న ఇల్లు.',
    'te',
  );
  const memories: AddressMemory[] = [
    {
      id: 'mem-ananya',
      addressKey: addressKey(home.addressText),
      addressText: home.addressText,
      locality: home.locality,
      coordinate: home.coordinate,
      structured: { ...learned, source: 'demo' },
      digipin: home.coordinate ? encodeDigipin(home.coordinate) : null,
      version: 1,
      isDemo: true,
      createdAt: iso(60 * 24 * 6),
      updatedAt: iso(60 * 24 * 6),
    },
  ];

  return { orders, memories, corrections: [], calls: [] };
}
