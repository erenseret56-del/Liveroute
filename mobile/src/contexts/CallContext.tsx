/** The in-progress customer call: capture → transcript → extraction → matching. */
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

import type { LanguageCode, MatchResult, ResultSource, StructuredAddress } from '@/types';

export interface CallDraft {
  callId: string | null;
  language: LanguageCode;
  consent: boolean;
  transcript: string;
  transcriptSource: ResultSource | null;
  audioUri: string | null;
  structured: StructuredAddress | null;
  extractionFallback: string | null;
  match: MatchResult | null;
}

const EMPTY: CallDraft = {
  callId: null,
  language: 'hinglish',
  consent: false,
  transcript: '',
  transcriptSource: null,
  audioUri: null,
  structured: null,
  extractionFallback: null,
  match: null,
};

interface CallValue {
  call: CallDraft;
  patch: (p: Partial<CallDraft>) => void;
  reset: (p?: Partial<CallDraft>) => void;
}

const Ctx = createContext<CallValue | null>(null);

export function CallProvider({ children }: { children: React.ReactNode }) {
  const [call, setCall] = useState<CallDraft>(EMPTY);
  const patch = useCallback((p: Partial<CallDraft>) => setCall((d) => ({ ...d, ...p })), []);
  const reset = useCallback((p?: Partial<CallDraft>) => setCall({ ...EMPTY, ...p }), []);
  const value = useMemo(() => ({ call, patch, reset }), [call, patch, reset]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCall() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCall must be used inside CallProvider');
  return v;
}
