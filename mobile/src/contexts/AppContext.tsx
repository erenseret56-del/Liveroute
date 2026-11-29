import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { DEMO_AGENT, DEMO_CUSTOMER } from '@/data/demo';
import { getServiceStatus } from '@/services/api/client';
import { OFFLINE_STATUS, type ServiceStatus } from '@/services/config';
import { setMapsBackend } from '@/services/maps/maps';
import { loadJson, saveJson, STORAGE_KEYS } from '@/services/storage/storage';
import type { AgentPrefs, LanguageCode, NotificationPrefs, PrivacyPrefs, Role, UserProfile } from '@/types';

export interface AppSettings {
  onboarded: boolean;
  role: Role | null;
  customerProfile: UserProfile;
  agentProfile: UserProfile;
  customerLanguage: LanguageCode;
  agentLanguage: LanguageCode;
  notifications: NotificationPrefs;
  privacy: PrivacyPrefs;
  agentPrefs: AgentPrefs;
  agentOnline: boolean;
}

const DEFAULTS: AppSettings = {
  onboarded: false,
  role: null,
  customerProfile: DEMO_CUSTOMER,
  agentProfile: DEMO_AGENT,
  customerLanguage: 'te',
  agentLanguage: 'hi',
  notifications: { deliveryUpdates: true, arrivalAlerts: true, promotions: false },
  privacy: { shareLiveLocationOnArrival: false, keepVoiceRecordings: false, allowCorrectionsFromAgents: true },
  agentPrefs: {
    voiceGuidance: true,
    speechRate: 1,
    autoArrivalMode: true,
    readCluesAloud: true,
    handsFreeDefault: false,
    simulationSpeedKmh: 28,
  },
  agentOnline: true,
};

interface AppContextValue extends AppSettings {
  hydrated: boolean;
  services: ServiceStatus;
  refreshServices: () => Promise<ServiceStatus>;
  update: (patch: Partial<AppSettings>) => void;
  setRole: (role: Role | null) => void;
  resetSettings: () => void;
}

const Ctx = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULTS);
  const [hydrated, setHydrated] = useState(false);
  const [services, setServices] = useState<ServiceStatus>(OFFLINE_STATUS);
  const first = useRef(true);

  useEffect(() => {
    (async () => {
      const saved = await loadJson<Partial<AppSettings>>(STORAGE_KEYS.app);
      if (saved) {
        setSettings((s) => ({
          ...s,
          ...saved,
          notifications: { ...s.notifications, ...saved.notifications },
          privacy: { ...s.privacy, ...saved.privacy },
          agentPrefs: { ...s.agentPrefs, ...saved.agentPrefs },
        }));
      }
      setHydrated(true);
    })();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (first.current) {
      first.current = false;
      return;
    }
    saveJson(STORAGE_KEYS.app, settings);
  }, [settings, hydrated]);

  const refreshServices = useCallback(async () => {
    const s = await getServiceStatus(true);
    setServices(s);
    setMapsBackend(s.backend && s.maps === 'google');
    return s;
  }, []);

  useEffect(() => {
    refreshServices();
  }, [refreshServices]);

  const update = useCallback((patch: Partial<AppSettings>) => setSettings((s) => ({ ...s, ...patch })), []);
  const setRole = useCallback((role: Role | null) => setSettings((s) => ({ ...s, role })), []);
  const resetSettings = useCallback(() => setSettings({ ...DEFAULTS, onboarded: true }), []);

  const value = useMemo<AppContextValue>(
    () => ({ ...settings, hydrated, services, refreshServices, update, setRole, resetSettings }),
    [settings, hydrated, services, refreshServices, update, setRole, resetSettings],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}
