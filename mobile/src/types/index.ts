export type Role = 'customer' | 'agent';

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
  /** The customer's original words for this step, in the original language. */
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
  directions: DirectionStep[];
  visualClues: string[];
  houseNumber: string | null;
  floor: string | null;
  gateDescription: string | null;
  additionalInstructions: string;
  confidence: number;
  clarificationNeeded: string[];
  source: ResultSource;
}

export type LandmarkMatchStatus = 'matched' | 'ambiguous' | 'unresolved' | 'confirmed' | 'demo';

export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  coordinate: LatLng;
  distanceMeters?: number;
  source: ResultSource;
}

export interface LandmarkMatch {
  landmark: string;
  status: LandmarkMatchStatus;
  place?: PlaceResult;
  candidates?: PlaceResult[];
}

export type AddressKind = 'home' | 'work' | 'other';

export interface SavedAddress {
  id: string;
  label: string;
  kind: AddressKind;
  /** Short human-readable area line, e.g. "Jayanagar 9th Block, Bengaluru". */
  areaLine: string;
  coordinate: LatLng | null;
  /** True once the customer confirmed the doorstep pin on the map. */
  locationVerified: boolean;
  gpsAccuracyMeters: number | null;
  structured: StructuredAddress;
  landmarkMatches: LandmarkMatch[];
  digipin: string | null;
  isDefault: boolean;
  isDemo: boolean;
  /** Increments every time an agent correction is applied. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type DeliveryStatus =
  | 'confirmed'
  | 'assigned'
  | 'picked_up'
  | 'approaching'
  | 'near'
  | 'delivered';

export interface Delivery {
  id: string;
  orderId: string;
  addressId: string;
  customerName: string;
  customerPhone: string;
  customerLanguage: LanguageCode;
  agentName: string;
  agentPhone: string;
  itemsSummary: string;
  status: DeliveryStatus;
  pickup: { name: string; coordinate: LatLng };
  agentPosition: LatLng | null;
  customerSharingLocation: boolean;
  customerLocation: LatLng | null;
  remainingMeters: number | null;
  etaMinutes: number | null;
  earnings: number;
  createdAt: string;
  assignedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  isDemo: boolean;
}

export interface AddressCorrection {
  id: string;
  addressId: string;
  deliveryId: string;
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

export interface UserProfile {
  name: string;
  phone: string;
  email: string;
}

export interface NotificationPrefs {
  deliveryUpdates: boolean;
  arrivalAlerts: boolean;
  promotions: boolean;
}

export interface PrivacyPrefs {
  shareLiveLocationOnArrival: boolean;
  keepVoiceRecordings: boolean;
  allowCorrectionsFromAgents: boolean;
}

export interface AgentPrefs {
  voiceGuidance: boolean;
  speechRate: number;
  autoArrivalMode: boolean;
  readCluesAloud: boolean;
  handsFreeDefault: boolean;
  simulationSpeedKmh: number;
}
