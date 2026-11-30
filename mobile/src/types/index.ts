export type LanguageCode = 'te' | 'hi' | 'en' | 'kn' | 'ta' | 'ml' | 'bn' | 'mr' | 'hinglish';

export interface Language {
  code: LanguageCode;
  label: string;
  native: string;
  /** BCP-47 tag used for speech recognition / text-to-speech. */
  bcp47: string;
}

export interface LatLng {
  latitude: number;
  longitude: number;
}

export type Maneuver = 'left' | 'right' | 'straight' | 'uturn' | 'arrive' | 'other';

export interface DirectionStep {
  step: number;
  instruction: string;
  /** The speaker's original words for this step, in the original language. */
  original?: string;
  maneuver?: Maneuver;
}

/** Where a piece of AI / service output came from. Always shown in the UI. */
export type ResultSource =
  | 'gemini'
  | 'local-parser'
  | 'sarvam'
  | 'whisper'
  | 'google'
  | 'osm'
  | 'demo'
  | 'manual';

/** Output of the address extraction engine (matches the backend JSON contract). */
export interface StructuredAddress {
  originalTranscript: string;
  language: string;
  landmarks: string[];
  /** Street / road names mentioned ("11th Main", "Temple Street"). */
  streets: string[];
  directions: DirectionStep[];
  visualClues: string[];
  /** What the destination building is ("Apartment with blue gate"). */
  buildingDescription: string | null;
  houseNumber: string | null;
  floor: string | null;
  gateDescription: string | null;
  additionalInstructions: string;
  confidence: number;
  clarificationNeeded: string[];
  source: ResultSource;
}

export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  coordinate: LatLng;
  distanceMeters?: number;
  source: ResultSource;
}

// ---------------------------------------------------------------------------
// Delivery platforms & orders
// ---------------------------------------------------------------------------

export type PlatformId = 'swiggy' | 'zomato' | 'other';

/**
 * How LiveRoute is connected to a platform.
 * - `demo`: clearly labelled sample orders from the demo adapter
 * - `connected`: authorised partner integration (not available in this prototype)
 * - `unavailable`: no integration configured
 */
export type PlatformConnection = 'demo' | 'connected' | 'unavailable';

export interface PlatformInfo {
  id: PlatformId;
  name: string;
  description: string;
  /** Small accent used for the monogram dot only. */
  accent: string;
  monogram: string;
}

export type OrderStatus = 'assigned' | 'picked_up' | 'en_route' | 'arriving' | 'delivered';

export interface ActiveOrder {
  id: string;
  platform: PlatformId;
  /** Order code as shown in the platform app. */
  orderCode: string;
  /** Masked customer identifier as the platform shows it (e.g. "Priya S. · ••21"). */
  customerRef: string;
  customerLanguage: LanguageCode;
  addressText: string;
  locality: string;
  coordinate: LatLng | null;
  /** Landmarks the customer typed on the platform. */
  landmarks: string[];
  /** Delivery instructions the customer typed on the platform. */
  instructions: string;
  itemsSummary: string;
  status: OrderStatus;
  earnings: number;
  pickup: { name: string; coordinate: LatLng };
  placedAt: string;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  /** Doorstep directions captured from a confirmed customer call. */
  callDirections: StructuredAddress | null;
  agentPosition: LatLng | null;
  remainingMeters: number | null;
  isDemo: boolean;
}

/**
 * Shared doorstep knowledge, keyed by a normalised address. Learned from calls and
 * agents' spoken corrections, and reused for every platform that delivers there.
 */
export interface AddressMemory {
  id: string;
  addressKey: string;
  addressText: string;
  locality: string;
  coordinate: LatLng | null;
  structured: StructuredAddress;
  digipin: string | null;
  version: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddressCorrection {
  id: string;
  memoryId: string;
  orderId: string;
  agentName: string;
  voiceTranscript: string;
  originalInstructions: DirectionStep[];
  correctedInstructions: DirectionStep[];
  addedVisualClues: string[];
  gateDescription: string | null;
  summary: string;
  source: ResultSource;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Call assistant & matching
// ---------------------------------------------------------------------------

export type MatchSignal = 'landmark' | 'visual' | 'direction' | 'locality' | 'building' | 'street' | 'proximity';

export interface MatchClue {
  signal: MatchSignal;
  /** true = supports the match, false = contradicts it. */
  supports: boolean;
  text: string;
}

export interface MatchCandidate {
  orderId: string;
  /** 0…1 */
  score: number;
  signals: Partial<Record<MatchSignal, number>>;
  clues: MatchClue[];
  explanation: string;
  usedMemory: boolean;
  distanceMeters: number | null;
  source: ResultSource;
}

export interface MatchResult {
  candidates: MatchCandidate[];
  /** Top two candidates are too close to call. */
  ambiguous: boolean;
  /** Best candidate is below the confidence floor. */
  lowConfidence: boolean;
  source: ResultSource;
  fallbackReason: string | null;
}

export interface CallSession {
  id: string;
  platform: PlatformId;
  language: LanguageCode;
  transcript: string;
  transcriptSource: ResultSource;
  structured: StructuredAddress;
  candidateOrderIds: string[];
  matchedOrderId: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Routing, translation, speech
// ---------------------------------------------------------------------------

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  maneuver: Maneuver;
  location: LatLng;
}

export interface RouteResult {
  coordinates: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
  steps: RouteStep[];
  source: ResultSource;
  provider: string;
}

export interface TranslationResult {
  text: string;
  source: ResultSource;
  provider: string;
}

export interface TranscriptionResult {
  transcript: string;
  languageCode: string | null;
  source: ResultSource;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export interface UserProfile {
  name: string;
  phone: string;
  email: string;
}

export interface NotificationPrefs {
  orderUpdates: boolean;
  arrivalAlerts: boolean;
  promotions: boolean;
}

export interface PrivacyPrefs {
  keepVoiceRecordings: boolean;
  /** Show the consent checklist before every call capture. */
  consentReminder: boolean;
  shareAddressMemory: boolean;
}

export interface AgentPrefs {
  voiceGuidance: boolean;
  speechRate: number;
  autoArrivalMode: boolean;
  readCluesAloud: boolean;
  handsFreeDefault: boolean;
  simulationSpeedKmh: number;
}
