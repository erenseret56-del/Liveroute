/**
 * Local data store for addresses, deliveries and agent corrections.
 * Persisted on-device with AsyncStorage so the single-device demo (customer and
 * agent on one phone) works end to end. The backend exposes the same entities
 * over Supabase (see backend/ and supabase/migrations) for multi-device use.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { buildDemoState, DEMO_AGENT, DEMO_CUSTOMER, DEMO_HUB } from '@/data/demo';
import { applyCorrection, type CorrectionProposal } from '@/services/ai/corrections';
import { loadJson, saveJson, STORAGE_KEYS } from '@/services/storage/storage';
import type { AddressCorrection, Delivery, DeliveryStatus, LanguageCode, SavedAddress } from '@/types';
import { orderId, uid } from '@/utils/id';

interface DataState {
  addresses: SavedAddress[];
  deliveries: Delivery[];
  corrections: AddressCorrection[];
}

export const STATUS_ORDER: DeliveryStatus[] = ['confirmed', 'assigned', 'picked_up', 'approaching', 'near', 'delivered'];

interface DataContextValue extends DataState {
  hydrated: boolean;
  getAddress: (id: string) => SavedAddress | undefined;
  getDelivery: (id: string) => Delivery | undefined;
  saveAddress: (a: SavedAddress) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
  createDelivery: (addressId: string, customerLanguage: LanguageCode, customerName?: string, customerPhone?: string) => Delivery;
  updateDelivery: (id: string, patch: Partial<Delivery>) => void;
  setDeliveryStatus: (id: string, status: DeliveryStatus) => void;
  saveCorrection: (input: {
    addressId: string;
    deliveryId: string;
    agentName: string;
    transcript: string;
    proposal: CorrectionProposal;
  }) => AddressCorrection | null;
  correctionsFor: (addressId: string) => AddressCorrection[];
  resetDemo: () => void;
}

const Ctx = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DataState>({ addresses: [], deliveries: [], corrections: [] });
  const [hydrated, setHydrated] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    (async () => {
      const saved = await loadJson<DataState>(STORAGE_KEYS.data);
      setState(saved && Array.isArray(saved.addresses) ? saved : buildDemoState());
      setHydrated(true);
    })();
  }, []);

  // Debounced persistence (agent position updates arrive frequently during rides).
  useEffect(() => {
    if (!hydrated) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveJson(STORAGE_KEYS.data, state), 400);
  }, [state, hydrated]);

  const getAddress = useCallback((id: string) => state.addresses.find((a) => a.id === id), [state.addresses]);
  const getDelivery = useCallback((id: string) => state.deliveries.find((d) => d.id === id), [state.deliveries]);

  const saveAddress = useCallback((a: SavedAddress) => {
    setState((s) => {
      const exists = s.addresses.some((x) => x.id === a.id);
      let addresses = exists ? s.addresses.map((x) => (x.id === a.id ? { ...a, updatedAt: new Date().toISOString() } : x)) : [a, ...s.addresses];
      if (a.isDefault) addresses = addresses.map((x) => ({ ...x, isDefault: x.id === a.id }));
      if (!addresses.some((x) => x.isDefault) && addresses.length) addresses[0] = { ...addresses[0], isDefault: true };
      return { ...s, addresses };
    });
  }, []);

  const deleteAddress = useCallback((id: string) => {
    setState((s) => {
      let addresses = s.addresses.filter((a) => a.id !== id);
      if (addresses.length && !addresses.some((a) => a.isDefault)) addresses = addresses.map((a, i) => ({ ...a, isDefault: i === 0 }));
      return { ...s, addresses };
    });
  }, []);

  const setDefaultAddress = useCallback((id: string) => {
    setState((s) => ({ ...s, addresses: s.addresses.map((a) => ({ ...a, isDefault: a.id === id })) }));
  }, []);

  const createDelivery = useCallback(
    (addressId: string, customerLanguage: LanguageCode, customerName = DEMO_CUSTOMER.name, customerPhone = DEMO_CUSTOMER.phone) => {
      const now = new Date().toISOString();
      const d: Delivery = {
        id: uid('d-'),
        orderId: orderId(),
        addressId,
        customerName,
        customerPhone,
        customerLanguage,
        agentName: DEMO_AGENT.name,
        agentPhone: DEMO_AGENT.phone,
        itemsSummary: 'Demo order · 3 items',
        status: 'assigned',
        pickup: DEMO_HUB,
        agentPosition: null,
        customerSharingLocation: false,
        customerLocation: null,
        remainingMeters: null,
        etaMinutes: null,
        earnings: 45,
        createdAt: now,
        assignedAt: now,
        pickedUpAt: null,
        deliveredAt: null,
        isDemo: true,
      };
      setState((s) => ({ ...s, deliveries: [d, ...s.deliveries] }));
      return d;
    },
    [],
  );

  const updateDelivery = useCallback((id: string, patch: Partial<Delivery>) => {
    setState((s) => ({ ...s, deliveries: s.deliveries.map((d) => (d.id === id ? { ...d, ...patch } : d)) }));
  }, []);

  const setDeliveryStatus = useCallback((id: string, status: DeliveryStatus) => {
    const now = new Date().toISOString();
    setState((s) => ({
      ...s,
      deliveries: s.deliveries.map((d) => {
        if (d.id !== id) return d;
        // Status only moves forward.
        if (STATUS_ORDER.indexOf(status) < STATUS_ORDER.indexOf(d.status)) return d;
        return {
          ...d,
          status,
          assignedAt: d.assignedAt ?? (STATUS_ORDER.indexOf(status) >= 1 ? now : null),
          pickedUpAt: d.pickedUpAt ?? (STATUS_ORDER.indexOf(status) >= 2 ? now : null),
          deliveredAt: status === 'delivered' ? now : d.deliveredAt,
          remainingMeters: status === 'delivered' ? 0 : d.remainingMeters,
          etaMinutes: status === 'delivered' ? 0 : d.etaMinutes,
        };
      }),
    }));
  }, []);

  const saveCorrection = useCallback<DataContextValue['saveCorrection']>(({ addressId, deliveryId, agentName, transcript, proposal }) => {
    const addr = stateRef.current.addresses.find((a) => a.id === addressId);
    if (!addr) return null;
    const now = new Date().toISOString();
    const created: AddressCorrection = {
      id: uid('c-'),
      addressId,
      deliveryId,
      agentName,
      voiceTranscript: transcript,
      originalInstructions: addr.structured.directions,
      correctedInstructions: proposal.correctedInstructions,
      addedVisualClues: proposal.addedVisualClues,
      gateDescription: proposal.gateDescription,
      summary: proposal.summary,
      source: proposal.source,
      createdAt: now,
    };
    setState((s) => ({
      ...s,
      addresses: s.addresses.map((a) =>
        a.id === addressId
          ? { ...a, structured: applyCorrection(a.structured, proposal), version: a.version + 1, updatedAt: now }
          : a,
      ),
      corrections: [created, ...s.corrections],
    }));
    return created;
  }, []);

  const correctionsFor = useCallback((addressId: string) => state.corrections.filter((c) => c.addressId === addressId), [state.corrections]);

  const resetDemo = useCallback(() => setState(buildDemoState()), []);

  const value = useMemo<DataContextValue>(
    () => ({
      ...state,
      hydrated,
      getAddress,
      getDelivery,
      saveAddress,
      deleteAddress,
      setDefaultAddress,
      createDelivery,
      updateDelivery,
      setDeliveryStatus,
      saveCorrection,
      correctionsFor,
      resetDemo,
    }),
    [state, hydrated, getAddress, getDelivery, saveAddress, deleteAddress, setDefaultAddress, createDelivery, updateDelivery, setDeliveryStatus, saveCorrection, correctionsFor, resetDemo],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData must be used inside DataProvider');
  return v;
}
