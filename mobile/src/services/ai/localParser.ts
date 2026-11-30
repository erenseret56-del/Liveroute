/**
 * On-device rule-based address parser.
 *
 * Used when the Gemini-backed extraction service is not configured or unreachable.
 * It is deliberately conservative: it only extracts phrases that are present in the
 * transcript and never invents house numbers, floors or landmarks. Anything missing is
 * reported back as a clarification question. Results are labelled `local-parser` in the UI.
 */
import type { DirectionStep, Maneuver, StructuredAddress } from '@/types';
import { titleCase } from '@/utils/format';

type Dict = Record<string, string>;

const SPLITTERS =
  /\s*(?:[,.;।|]|\bphir\b|\bfir\b|\bthen\b|\band then\b|\buske baad\b|\bus ke baad\b|\bafter that\b|फिर|उसके बाद|తర్వాత|ఆ తర్వాత|ನಂತರ|ಆಮೇಲೆ|பிறகு|அப்புறம்|പിന്നെ|তারপর|मग)\s*/giu;

const MANEUVER_WORDS: Record<Exclude<Maneuver, 'arrive' | 'other'>, string[]> = {
  left: [
    'left', 'baaye', 'baayen', 'bayen', 'baen', 'baye', 'ulta', 'ulte', 'edama', 'edamaki', 'edam', 'edakke', 'edagade', 'idathu', 'idadhu',
    'बाएं', 'बाएँ', 'बायें', 'बाये', 'बाईं', 'ఎడమ', 'ಎಡ', 'இடது', 'ഇടത്', 'বাঁ', 'डावी', 'डावीकडे',
  ],
  right: [
    'right', 'daaye', 'daayen', 'dayen', 'daen', 'daye', 'seedha haath', 'kudi', 'balakke', 'balagade', 'valathu', 'valadhu',
    'दाएं', 'दाएँ', 'दायें', 'दाये', 'दाईं', 'కుడి', 'ಬಲ', 'வலது', 'വലത്', 'ডান', 'उजवी', 'उजवीकडे',
  ],
  straight: [
    'straight', 'seedha', 'seedhe', 'sidha', 'sidhe', 'aage', 'neruga', 'sootiga', 'nera', 'nerey', 'naeraga', 'go ahead',
    'सीधा', 'सीधे', 'आगे', 'నేరుగా', 'సూటిగా', 'ನೇರ', 'நேராக', 'நேரா', 'നേരെ', 'সোজা', 'सरळ',
  ],
  uturn: ['u-turn', 'u turn', 'uturn', 'wapas mud', 'yu-टर्न', 'यू-टर्न'],
};

const ORDINALS: Dict = {
  ek: 'first', pehla: 'first', pehli: 'first', pehle: 'first', first: 'first', '1st': 'first', modati: 'first', modala: 'first', mudhal: 'first',
  doosra: 'second', doosri: 'second', dusra: 'second', dusri: 'second', second: 'second', '2nd': 'second', rendava: 'second', eradane: 'second', irandavathu: 'second',
  teesra: 'third', teesri: 'third', tisra: 'third', third: 'third', '3rd': 'third', moodava: 'third',
  'पहला': 'first', 'पहली': 'first', 'पहले': 'first', 'एक': 'first', 'दूसरा': 'second', 'दूसरी': 'second', 'तीसरा': 'third', 'तीसरी': 'third',
  'మొదటి': 'first', 'రెండవ': 'second', 'మూడవ': 'third', 'ಮೊದಲ': 'first', 'ಎರಡನೇ': 'second', 'முதல்': 'first', 'இரண்டாவது': 'second', 'ആദ്യ': 'first', 'രണ്ടാമ': 'second', 'প্রথম': 'first', 'দ্বিতীয়': 'second', 'पहिल्या': 'first', 'दुसऱ्या': 'second',
};

/** Landmark keywords → English canonical noun (kept as spoken where it's a proper name). */
const LANDMARK_WORDS: Dict = {
  mandir: 'Mandir', temple: 'Temple', masjid: 'Masjid', mosque: 'Mosque', church: 'Church', gurudwara: 'Gurudwara', dargah: 'Dargah',
  gudi: 'Temple', devasthana: 'Temple', koil: 'Temple', kovil: 'Temple', school: 'School', college: 'College', hospital: 'Hospital',
  clinic: 'Clinic', shop: 'Shop', dukaan: 'Shop', dukan: 'Shop', store: 'Store', market: 'Market', bazaar: 'Bazaar', park: 'Park',
  maidan: 'Ground', ground: 'Ground', chowk: 'Chowk', circle: 'Circle', bank: 'Bank', atm: 'ATM', pump: 'Pump', dairy: 'Dairy',
  medical: 'Medical', pharmacy: 'Pharmacy', bakery: 'Bakery', hotel: 'Hotel', restaurant: 'Restaurant', dhaba: 'Dhaba', tank: 'Tank',
  tower: 'Tower', station: 'Station', stop: 'Stop', office: 'Office', apartment: 'Apartment', apartments: 'Apartments', complex: 'Complex',
  society: 'Society', nagar: 'Nagar', colony: 'Colony', mall: 'Mall', theatre: 'Theatre', cinema: 'Cinema', library: 'Library', gym: 'Gym',
  salon: 'Salon', kirana: 'Kirana Store', tiffin: 'Tiffin Centre', hall: 'Hall', bridge: 'Bridge', pul: 'Bridge', flyover: 'Flyover',
};

const SCRIPT_LANDMARKS: Dict = {
  'शिव मंदिर': 'Shiv Mandir', 'मंदिर': 'Mandir', 'मस्जिद': 'Masjid', 'स्कूल': 'School', 'दुकान': 'Shop', 'पार्क': 'Park', 'अस्पताल': 'Hospital', 'डेयरी': 'Dairy',
  'శివాలయం': 'Shiv Temple', 'గుడి': 'Temple', 'ఆలయం': 'Temple', 'పాఠశాల': 'School', 'స్కూల్': 'School', 'దుకాణం': 'Shop', 'షాప్': 'Shop', 'పార్క్': 'Park', 'ఆసుపత్రి': 'Hospital',
  'ಶಿವ ದೇವಸ್ಥಾನ': 'Shiv Temple', 'ದೇವಸ್ಥಾನ': 'Temple', 'ಗುಡಿ': 'Temple', 'ಶಾಲೆ': 'School', 'ಅಂಗಡಿ': 'Shop', 'ಪಾರ್ಕ್': 'Park',
  'சிவன் கோயில்': 'Shiv Temple', 'கோயில்': 'Temple', 'பள்ளி': 'School', 'கடை': 'Shop', 'பூங்கா': 'Park',
  'ശിവക്ഷേത്ര': 'Shiv Temple', 'ക്ഷേത്ര': 'Temple', 'കട': 'Shop', 'শিব মন্দির': 'Shiv Mandir', 'মন্দির': 'Mandir', 'দোকান': 'Shop', 'शिव मंदिरा': 'Shiv Mandir',
};

const MULTIWORD_LANDMARKS = ['petrol pump', 'bus stop', 'water tank', 'police station', 'post office', 'medical store', 'kirana store', 'general store', 'railway station', 'metro station', 'tea stall', 'chai stall', 'paan shop', 'milk booth'];

const COLORS: Dict = {
  neeli: 'Blue', neela: 'Blue', neele: 'Blue', blue: 'Blue', laal: 'Red', lal: 'Red', red: 'Red', hara: 'Green', hari: 'Green', hare: 'Green',
  green: 'Green', peela: 'Yellow', peeli: 'Yellow', yellow: 'Yellow', safed: 'White', white: 'White', kala: 'Black', kaala: 'Black', kali: 'Black',
  black: 'Black', orange: 'Orange', narangi: 'Orange', gulabi: 'Pink', pink: 'Pink', brown: 'Brown', grey: 'Grey', gray: 'Grey', silver: 'Silver',
  'नीला': 'Blue', 'नीली': 'Blue', 'नीले': 'Blue', 'लाल': 'Red', 'हरा': 'Green', 'हरी': 'Green', 'पीला': 'Yellow', 'पीली': 'Yellow', 'सफेद': 'White', 'सफ़ेद': 'White', 'काला': 'Black',
  'నీలి': 'Blue', 'నీలం': 'Blue', 'ఎరుపు': 'Red', 'ఎర్ర': 'Red', 'ఆకుపచ్చ': 'Green', 'పచ్చ': 'Green', 'పసుపు': 'Yellow', 'తెల్ల': 'White', 'నల్ల': 'Black',
  'ನೀಲಿ': 'Blue', 'ಕೆಂಪು': 'Red', 'ಹಸಿರು': 'Green', 'ಹಳದಿ': 'Yellow', 'ಬಿಳಿ': 'White', 'ಕಪ್ಪು': 'Black',
  'நீல': 'Blue', 'சிவப்பு': 'Red', 'பச்சை': 'Green', 'மஞ்சள்': 'Yellow', 'வெள்ளை': 'White', 'கருப்பு': 'Black',
  'നീല': 'Blue', 'ചുവന്ന': 'Red', 'പച്ച': 'Green', 'নীল': 'Blue', 'লাল': 'Red', 'সবুজ': 'Green', 'निळ्या': 'Blue', 'निळा': 'Blue', 'हिरवा': 'Green',
};

const OBJECTS: Dict = {
  gate: 'gate', darwaza: 'door', darwaja: 'door', door: 'door', ghar: 'house', house: 'house', makaan: 'house', makan: 'house', building: 'building',
  wall: 'wall', deewar: 'wall', diwar: 'wall', shutter: 'shutter', grill: 'grill', railing: 'railing', car: 'car', scooter: 'scooter', board: 'board',
  'गेट': 'gate', 'दरवाजा': 'door', 'दरवाज़ा': 'door', 'घर': 'house', 'मकान': 'house', 'दीवार': 'wall',
  'గేటు': 'gate', 'గేట్': 'gate', 'తలుపు': 'door', 'ఇల్లు': 'house', 'ఇంటి': 'house', 'గోడ': 'wall',
  'ಗೇಟ್': 'gate', 'ಬಾಗಿಲು': 'door', 'ಮನೆ': 'house', 'ಗೋಡೆ': 'wall',
  'கேட்': 'gate', 'கதவு': 'door', 'வீடு': 'house', 'சுவர்': 'wall',
  'ഗേറ്റ': 'gate', 'വീട്': 'house', 'গেট': 'gate', 'বাড়ি': 'house', 'दार': 'door',
};

const GATE_WORDS = ['gate', 'darwaza', 'darwaja', 'door', 'entrance', 'गेट', 'दरवाजा', 'దరవాజ', 'గేటు', 'గేట్', 'ಗೇಟ್', 'கேட்', 'ഗേറ്റ', 'গেট'];
const DESTINATION_WORDS = ['ghar', 'house', 'makaan', 'makan', 'home', 'घर', 'मकान', 'ఇల్లు', 'ಮನೆ', 'வீடு', 'വീട്', 'বাড়ি', 'flat', 'building', 'apartment', 'apartments', 'villa', 'society', 'residency'];
/** Words that describe the destination building itself, not a landmark on the way. */
const BUILDING_TYPES: Dict = {
  apartment: 'Apartment', apartments: 'Apartment', flat: 'Apartment', flats: 'Apartment', society: 'Apartment', residency: 'Apartment', complex: 'Building complex',
  building: 'Building', villa: 'Villa', bungalow: 'Bungalow', ghar: 'House', house: 'House', makaan: 'House', makan: 'House', home: 'House',
  'घर': 'House', 'मकान': 'House', 'ఇల్లు': 'House', 'ಮನೆ': 'House', 'வீடு': 'House', 'വീട്': 'House', 'বাড়ি': 'House',
};
/** Words that complete a landmark phrase: "medical" + "shop". */
const LANDMARK_SUFFIX = new Set(['shop', 'store', 'stores', 'centre', 'center', 'hall', 'stand', 'stop', 'office', 'booth', 'stall', 'complex', 'school', 'hospital', 'bank', 'temple', 'mandir']);
const STREET_WORDS = ['galli', 'gali', 'lane', 'road', 'street', 'cross', 'marg', 'गली', 'गल्ली', 'వీధి', 'ರಸ್ತೆ', 'தெரு', 'വഴി', 'গলি'];
const STOPWORDS = new Set([
  'wali', 'wala', 'wale', 'ke', 'ki', 'ka', 'the', 'a', 'an', 'near', 'paas', 'pass', 'se', 'at', 'of', 'by', 'opposite', 'saamne', 'samne',
  'piche', 'peeche', 'behind', 'beside', 'bagal', 'next', 'to', 'go', 'jao', 'aao', 'aana', 'come', 'is', 'hai', 'mein', 'me', 'in', 'from',
  'and', 'aur', 'my', 'our', 'mera', 'hamara', 'take', 'turn', 'lo', 'lena', 'then', 'phir', 'ek', 'there', 'here', 'yahan', 'wahan', 'on',
]);

const isLatin = (w: string) => /^[\x00-\x7F]+$/.test(w);

function findWord(segLower: string, words: string[]): string | null {
  for (const w of words) {
    if (isLatin(w)) {
      const re = new RegExp(`(^|[^a-z0-9])${w.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}([^a-z0-9]|$)`, 'i');
      if (re.test(segLower)) return w;
    } else if (segLower.includes(w)) {
      return w;
    }
  }
  return null;
}

function detectManeuver(seg: string): Maneuver | null {
  // Order matters: "seedha haath" (right hand) must win over "seedha" (straight).
  if (findWord(seg, MANEUVER_WORDS.uturn)) return 'uturn';
  if (findWord(seg, MANEUVER_WORDS.right)) return 'right';
  if (findWord(seg, MANEUVER_WORDS.left)) return 'left';
  if (findWord(seg, MANEUVER_WORDS.straight)) return 'straight';
  return null;
}

function detectOrdinal(seg: string): string | null {
  for (const [k, v] of Object.entries(ORDINALS)) {
    if (findWord(seg, [k])) return v;
  }
  return null;
}

function detectDistance(seg: string): string | null {
  const m = seg.match(/(\d+)\s*(m|mtr|meter|metre|meters|metres|km|kadam|steps)\b/i);
  if (!m) return null;
  const unit = /km/i.test(m[2]) ? 'km' : /kadam|steps/i.test(m[2]) ? 'steps' : 'm';
  return `${m[1]} ${unit}`;
}

function detectSide(seg: string): 'left' | 'right' | null {
  if (/(on (the|your) left|left side|left hand|baayi taraf|baayen taraf|left mein|left me)/i.test(seg)) return 'left';
  if (/(on (the|your) right|right side|right hand|daayi taraf|daayen taraf|right mein|right me|seedhe haath)/i.test(seg)) return 'right';
  return null;
}

function extractLandmark(original: string, lower: string, skipBuilding = false): string | null {
  for (const [script, english] of Object.entries(SCRIPT_LANDMARKS)) {
    if (original.includes(script)) return `${english} (${script})`;
  }
  for (const mw of MULTIWORD_LANDMARKS) {
    const idx = lower.indexOf(mw);
    if (idx >= 0) {
      const before = lower.slice(0, idx).trim().split(/\s+/).filter((w) => w && !STOPWORDS.has(w));
      const name = [...before.slice(-1), mw].join(' ');
      return titleCase(name);
    }
  }
  const words = lower.replace(/[^a-z0-9\s'-]/gi, ' ').split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const kw = words[i];
    if (!(kw in LANDMARK_WORDS)) continue;
    if (skipBuilding && kw in BUILDING_TYPES) continue;
    if (kw === 'ground' && words[i + 1] === 'floor') continue; // "ground floor" is a floor, not a landmark
    const suffix: string[] = [];
    for (let j = i + 1; j < words.length && suffix.length < 1 && LANDMARK_SUFFIX.has(words[j]); j++) suffix.push(words[j]);
    const prefix: string[] = [];
    for (let j = i - 1; j >= 0 && prefix.length < 2; j--) {
      if (STOPWORDS.has(words[j]) || STREET_WORDS.includes(words[j])) break;
      prefix.unshift(words[j]);
    }
    const phrase = [...prefix, kw, ...suffix].join(' ');
    return restoreCase(titleCase(phrase), original);
  }
  return null;
}

/** Keep acronyms as spoken/typed (e.g. "BDA Complex" rather than "Bda Complex"). */
function restoreCase(phrase: string, original: string): string {
  const originals = original.split(/[^A-Za-z0-9]+/);
  return phrase
    .split(' ')
    .map((w) => originals.find((o) => o.toLowerCase() === w.toLowerCase() && /^[A-Z0-9]{2,}$/.test(o)) ?? w)
    .join(' ');
}

function extractVisualClues(original: string, lower: string): string[] {
  const clues: string[] = [];
  const colorKeys = Object.keys(COLORS);
  const objectKeys = Object.keys(OBJECTS);
  const color = findWord(lower, colorKeys) ?? findWord(original, colorKeys.filter((k) => !isLatin(k)));
  const object = findWord(lower, objectKeys) ?? findWord(original, objectKeys.filter((k) => !isLatin(k)));
  if (color && object) clues.push(`${COLORS[color]} ${OBJECTS[object]}`);
  else if (color) clues.push(`${COLORS[color]} coloured front`);
  const extras: [RegExp, string][] = [
    [/\b(neem|peepal|pipal|banyan|mango|coconut)\b.*\b(tree|ped)\b|\b(tree|ped)\b/i, 'Tree near the entrance'],
    [/\bname ?plate\b/i, 'Nameplate on the gate'],
    [/\b(shutter)\b/i, 'Shutter in front'],
    [/\b(corner)\b/i, 'Corner house'],
    [/\b(temple|mandir) ke saamne|opposite (the )?(temple|mandir)\b/i, 'Opposite the temple'],
  ];
  for (const [re, label] of extras) if (re.test(lower) && !clues.includes(label)) clues.push(label);
  return clues;
}

function extractFloor(lower: string, original: string): string | null {
  const m = lower.match(/\b(ground|first|second|third|fourth|fifth|top|\d+(?:st|nd|rd|th)?)\s*floor\b/);
  if (m) return titleCase(`${m[1]} floor`);
  const hi: Dict = { pehli: 'First floor', doosri: 'Second floor', dusri: 'Second floor', teesri: 'Third floor', chauthi: 'Fourth floor' };
  const mh = lower.match(/\b(pehli|doosri|dusri|teesri|chauthi)\s*manzil\b/);
  if (mh) return hi[mh[1]];
  if (/\b(upar wala|upar wali|upstairs)\b/.test(lower)) return 'Upper floor (number not specified)';
  if (original.includes('మొదటి అంతస్తు')) return 'First floor';
  if (original.includes('पहली मंजिल') || original.includes('पहली मंज़िल')) return 'First floor';
  return null;
}

function extractHouseNumber(lower: string): string | null {
  const m =
    lower.match(/\b(?:house|h\.?\s?no|makaan|makan|flat|door|plot|ghar)\s*(?:no\.?|number|num|#)?\s*[:#-]?\s*([0-9]+[a-z]?(?:[/-][0-9a-z]+)?)\b/) ??
    lower.match(/#\s*([0-9]+[a-z]?(?:[/-][0-9a-z]+)?)/) ??
    lower.match(/\b(?:no\.?|number)\s*([0-9]+[a-z]?(?:[/-][0-9a-z]+)?)\b/);
  return m ? m[1].toUpperCase() : null;
}

function directionInstruction(m: Maneuver, ordinal: string | null, distance: string | null, landmark: string | null, relation = 'at'): string {
  switch (m) {
    case 'left':
    case 'right': {
      const base = ordinal ? `Take the ${ordinal} ${m}` : `Turn ${m}`;
      return landmark ? `${base} ${relation} ${landmark}` : distance ? `${base} after ${distance}` : base;
    }
    case 'straight':
      return distance ? `Continue straight for ${distance}` : landmark ? `Continue straight past ${landmark}` : 'Continue straight';
    case 'uturn':
      return 'Make a U-turn';
    default:
      return 'Continue';
  }
}

const ORDINAL_ROAD = /\b(\d{1,3}(?:st|nd|rd|th)?\s+(?:main|cross|a main|a cross|b main|b cross))(\s+road)?\b/g;
const NAMED_ROAD = /\b([a-z]{3,}(?:\s[a-z]{3,})?)\s(road|street|marg|lane)\b/g;
const NOT_STREET_START = new Set([...STOPWORDS, 'galli', 'gali', 'main', 'cross', 'left', 'right', 'seedha', 'straight', 'u-turn', 'same', 'this', 'that', 'wali', 'wala', 'first', 'second', 'third', 'next', 'last']);

/** Street and road names: "11th Main Road", "4th Cross", "Temple Street". */
function extractStreets(text: string): string[] {
  const lower = text.toLowerCase();
  const out: string[] = [];
  for (const m of lower.matchAll(ORDINAL_ROAD)) out.push(titleCase(`${m[1]}${m[2] ?? ''}`.trim()));
  for (const m of lower.matchAll(NAMED_ROAD)) {
    const words = m[1].split(' ').filter((w) => !NOT_STREET_START.has(w));
    if (!words.length || words.some((w) => /^\d/.test(w))) continue;
    out.push(titleCase(`${words.join(' ')} ${m[2]}`));
  }
  return [...new Set(out)];
}

function buildingType(original: string, lower: string): string | null {
  for (const [w, label] of Object.entries(BUILDING_TYPES)) if (findWord(isLatin(w) ? lower : original, [w])) return label;
  return null;
}

export function parseAddressLocally(transcript: string, language: string): StructuredAddress {
  const text = transcript.trim();
  const segments = text
    .split(SPLITTERS)
    .map((s) => s?.trim())
    .filter((s): s is string => !!s && s.length > 1);

  const landmarks: string[] = [];
  const directions: DirectionStep[] = [];
  const visualClues: string[] = [];
  const leftovers: string[] = [];
  let gateDescription: string | null = null;
  let destinationNote: string | null = null;
  let buildingDescription: string | null = null;

  for (const seg of segments) {
    const lower = seg.toLowerCase();
    const isDestination = !!(findWord(lower, DESTINATION_WORDS) || findWord(seg, DESTINATION_WORDS.filter((w) => !isLatin(w))));
    const landmark = extractLandmark(seg, lower, isDestination);
    const maneuver = detectManeuver(lower) ?? detectManeuver(seg);
    const clues = extractVisualClues(seg, lower);
    const isStreet = !!(findWord(lower, STREET_WORDS) || findWord(seg, STREET_WORDS.filter((w) => !isLatin(w))));
    const hasGate = !!(findWord(lower, GATE_WORDS) || findWord(seg, GATE_WORDS.filter((w) => !isLatin(w))));
    const side = detectSide(lower);
    let used = false;

    if (landmark && !landmarks.includes(landmark)) {
      landmarks.push(landmark);
      used = true;
      if (isStreet && !maneuver) {
        directions.push({ step: 0, instruction: `Enter the ${landmark} lane`, original: seg, maneuver: 'other' });
      }
    }

    if (maneuver && !(isDestination && maneuver === 'straight' && side)) {
      const relation = /\b(after|ke baad|ke bad|baad|past)\b/.test(lower) ? 'after' : /\b(before|se pehle)\b/.test(lower) ? 'before' : 'at';
      const instruction = directionInstruction(maneuver, detectOrdinal(lower) ?? detectOrdinal(seg), detectDistance(lower), landmark && !isStreet ? landmark : null, relation);
      directions.push({ step: 0, instruction, original: seg, maneuver });
      used = true;
    }

    for (const c of clues) if (!visualClues.includes(c)) visualClues.push(c);
    if (clues.length) used = true;

    if (hasGate) {
      const gateClue = clues.find((c) => /gate|door/i.test(c));
      // A colour-based clue wins; a plain mention never overwrites an earlier, richer description.
      if (gateClue) gateDescription = `${gateClue}${side ? ` on the ${side}` : ''}`;
      else if (!gateDescription) gateDescription = seg.charAt(0).toUpperCase() + seg.slice(1);
      used = true;
    }

    if (isDestination) {
      const clue = clues[0];
      const type = buildingType(seg, lower);
      if (type) {
        const clueObject = clue?.split(' ').pop()?.toLowerCase();
        buildingDescription = !clue ? type : clueObject === type.toLowerCase() ? clue : `${type} with ${clue.toLowerCase()}`;
      }
      const noun = type && type !== 'House' ? type.toLowerCase() : 'house';
      destinationNote = clue
        ? `Look for the ${noun} with the ${clue.toLowerCase()}${side ? ` on your ${side}` : ''}`
        : side
          ? `The house is on your ${side}`
          : null;
      used = used || !!destinationNote;
    }

    if (!used && !extractFloor(lower, seg) && !extractHouseNumber(lower)) leftovers.push(seg);
  }

  if (destinationNote) directions.push({ step: 0, instruction: destinationNote, maneuver: 'arrive' });
  directions.forEach((d, i) => (d.step = i + 1));

  const floor = extractFloor(text.toLowerCase(), text);
  const houseNumber = extractHouseNumber(text.toLowerCase());

  const clarificationNeeded: string[] = [];
  if (!landmarks.length) clarificationNeeded.push('Which landmark is closest to your home?');
  if (!directions.some((d) => d.maneuver && d.maneuver !== 'arrive' && d.maneuver !== 'other'))
    clarificationNeeded.push('Which way should the agent turn after the landmark?');
  if (!visualClues.length && !houseNumber) clarificationNeeded.push('What does your gate or door look like, or what is the house number?');

  let confidence = 0.3;
  if (landmarks.length) confidence += 0.2;
  if (directions.length) confidence += 0.2;
  if (visualClues.length || houseNumber) confidence += 0.15;
  if (!leftovers.length) confidence += 0.05;
  confidence = Math.min(0.85, confidence); // rule-based output is never presented as high certainty

  return {
    originalTranscript: text,
    language,
    landmarks,
    streets: extractStreets(text),
    directions,
    visualClues,
    buildingDescription,
    houseNumber,
    floor,
    gateDescription,
    additionalInstructions: leftovers.join('. '),
    confidence: Number(confidence.toFixed(2)),
    clarificationNeeded,
    source: 'local-parser',
  };
}
