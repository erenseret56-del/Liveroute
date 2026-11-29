/** Holds the in-progress address while the customer moves through voice → understanding → map. */
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

import type { AddressKind, LandmarkMatch, LanguageCode, LatLng, ResultSource, SavedAddress, StructuredAddress } from '@/types';
import { LANGUAGES } from '@/constants/languages';

export interface AddressDraft {
  editingAddressId: string | null;
  language: LanguageCode;
  transcript: string;
  transcriptSource: ResultSource | null;
  audioUri: string | null;
  structured: StructuredAddress | null;
  extractionFallback: string | null;
  label: string;
  kind: AddressKind;
  coordinate: LatLng | null;
  gpsAccuracyMeters: number | null;
  areaLine: string;
  matches: LandmarkMatch[];
}

const EMPTY: AddressDraft = {
  editingAddressId: null,
  language: 'hinglish',
  transcript: '',
  transcriptSource: null,
  audioUri: null,
  structured: null,
  extractionFallback: null,
  label: 'Home',
  kind: 'home',
  coordinate: null,
  gpsAccuracyMeters: null,
  areaLine: '',
  matches: [],
};

interface DraftValue {
  draft: AddressDraft;
  patch: (p: Partial<AddressDraft>) => void;
  reset: (p?: Partial<AddressDraft>) => void;
}

const Ctx = createContext<DraftValue | null>(null);

export function DraftProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<AddressDraft>(EMPTY);
  const patch = useCallback((p: Partial<AddressDraft>) => setDraft((d) => ({ ...d, ...p })), []);
  const reset = useCallback((p?: Partial<AddressDraft>) => setDraft({ ...EMPTY, ...p }), []);
  const value = useMemo(() => ({ draft, patch, reset }), [draft, patch, reset]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDraft() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useDraft must be used inside DraftProvider');
  return v;
}

/** Load a saved address into the draft for editing. */
export function draftFromAddress(a: SavedAddress): Partial<AddressDraft> {
  const lang = LANGUAGES.find((l) => l.code === a.structured.language)?.code ?? 'hinglish';
  return {
    editingAddressId: a.id,
    language: lang,
    transcript: a.structured.originalTranscript,
    transcriptSource: a.structured.source,
    structured: a.structured,
    label: a.label,
    kind: a.kind,
    coordinate: a.coordinate,
    gpsAccuracyMeters: a.gpsAccuracyMeters,
    areaLine: a.areaLine,
    matches: a.landmarkMatches,
  };
}
