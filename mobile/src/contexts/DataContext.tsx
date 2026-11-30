/**
 * Delivery-partner data store: active orders (from the platform adapter), shared
 * address memory, spoken corrections and call sessions. Persisted on-device; the
 * backend exposes the same entities over Supabase for multi-device use.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { buildDemoState } from '@/data/demo';
import { applyCorrection, type CorrectionProposal } from '@/services/ai/corrections';
import { encodeDigipin, isWithinDigipinBounds } from '@/services/digipin/digipin';
import { addressKey } from '@/services/memory/addressKey';
import { directionsForOrder, findMemory } from '@/services/memory/memory';
import { loadJson, saveJson, STORAGE_KEYS } from '@/services/storage/storage';
import type { ActiveOrder, AddressCorrection, AddressMemory, CallSession, OrderStatus, PlatformId, StructuredAddress } from '@/types';
import { uid } from '@/utils/id';

interface DataState {
  orders: ActiveOrder[];
  memories: AddressMemory[];
  corrections: AddressCorrection[];
  calls: CallSession[];
}

export const STATUS_ORDER: OrderStatus[] = ['assigned', 'picked_up', 'en_route', 'arriving', 'delivered'];

interface DataContextValue extends DataState {
  hydrated: boolean;
  getOrder: (id: string) => ActiveOrder | undefined;
  activeOrders: (platform: PlatformId | null) => ActiveOrder[];
  deliveredOrders: () => ActiveOrder[];
  memoryFor: (order: ActiveOrder) => AddressMemory | undefined;
  getMemory: (id: string) => AddressMemory | undefined;
  updateOrder: (id: string, patch: Partial<ActiveOrder>) => void;
  setOrderStatus: (id: string, status: OrderStatus) => void;
  saveCall: (call: CallSession) => void;
  confirmMatch: (callId: string, orderId: string, structured: StructuredAddress) => void;
  saveCorrection: (input: { orderId: string; agentName: string; transcript: string; proposal: CorrectionProposal }) => AddressCorrection | null;
  correctionsFor: (memoryId: string) => AddressCorrection[];
  resetDemo: () => void;
}

const Ctx = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DataState>({ orders: [], memories: [], corrections: [], calls: [] });
  const [hydrated, setHydrated] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    (async () => {
      const saved = await loadJson<DataState>(STORAGE_KEYS.data);
      setState(saved && Array.isArray(saved.orders) ? saved : buildDemoState());
      setHydrated(true);
    })();
  }, []);

  // Debounced persistence (position updates arrive frequently during rides).
  useEffect(() => {
    if (!hydrated) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveJson(STORAGE_KEYS.data, state), 400);
  }, [state, hydrated]);

  const getOrder = useCallback((id: string) => state.orders.find((o) => o.id === id), [state.orders]);
  const activeOrders = useCallback(
    (platform: PlatformId | null) => state.orders.filter((o) => o.status !== 'delivered' && (!platform || o.platform === platform)),
    [state.orders],
  );
  const deliveredOrders = useCallback(
    () => state.orders.filter((o) => o.status === 'delivered').sort((a, b) => (b.deliveredAt ?? '').localeCompare(a.deliveredAt ?? '')),
    [state.orders],
  );
  const memoryFor = useCallback((order: ActiveOrder) => findMemory(order, state.memories), [state.memories]);
  const getMemory = useCallback((id: string) => state.memories.find((m) => m.id === id), [state.memories]);

  const updateOrder = useCallback((id: string, patch: Partial<ActiveOrder>) => {
    setState((s) => ({ ...s, orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) }));
  }, []);

  const setOrderStatus = useCallback((id: string, status: OrderStatus) => {
    const now = new Date().toISOString();
    setState((s) => ({
      ...s,
      orders: s.orders.map((o) => {
        if (o.id !== id || STATUS_ORDER.indexOf(status) < STATUS_ORDER.indexOf(o.status)) return o; // forward only
        return {
          ...o,
          status,
          pickedUpAt: o.pickedUpAt ?? (STATUS_ORDER.indexOf(status) >= 1 ? now : null),
          deliveredAt: status === 'delivered' ? now : o.deliveredAt,
          remainingMeters: status === 'delivered' ? 0 : o.remainingMeters,
        };
      }),
    }));
  }, []);

  const saveCall = useCallback((call: CallSession) => {
    setState((s) => ({ ...s, calls: [call, ...s.calls.filter((c) => c.id !== call.id)].slice(0, 50) }));
  }, []);

  const confirmMatch = useCallback((callId: string, orderId: string, structured: StructuredAddress) => {
    setState((s) => ({
      ...s,
      calls: s.calls.map((c) => (c.id === callId ? { ...c, matchedOrderId: orderId, structured } : c)),
      orders: s.orders.map((o) => (o.id === orderId ? { ...o, callDirections: structured } : o)),
    }));
  }, []);

  const saveCorrection = useCallback<DataContextValue['saveCorrection']>(({ orderId, agentName, transcript, proposal }) => {
    const order = stateRef.current.orders.find((o) => o.id === orderId);
    if (!order) return null;
    const existing = findMemory(order, stateRef.current.memories);
    const base = directionsForOrder(order, existing).structured;
    const now = new Date().toISOString();
    const memory: AddressMemory = existing ?? {
      id: uid('mem-'),
      addressKey: addressKey(order.addressText),
      addressText: order.addressText,
      locality: order.locality,
      coordinate: order.coordinate,
      structured: base,
      digipin: order.coordinate && isWithinDigipinBounds(order.coordinate) ? encodeDigipin(order.coordinate) : null,
      version: 0,
      isDemo: order.isDemo,
      createdAt: now,
      updatedAt: now,
    };
    const correction: AddressCorrection = {
      id: uid('c-'),
      memoryId: memory.id,
      orderId,
      agentName,
      voiceTranscript: transcript,
      originalInstructions: base.directions,
      correctedInstructions: proposal.correctedInstructions,
      addedVisualClues: proposal.addedVisualClues,
      gateDescription: proposal.gateDescription,
      summary: proposal.summary,
      source: proposal.source,
      createdAt: now,
    };
    const updated: AddressMemory = { ...memory, structured: applyCorrection(base, proposal), version: memory.version + 1, updatedAt: now };
    setState((s) => ({
      ...s,
      memories: existing ? s.memories.map((m) => (m.id === memory.id ? updated : m)) : [updated, ...s.memories],
      corrections: [correction, ...s.corrections],
    }));
    return correction;
  }, []);

  const correctionsFor = useCallback((memoryId: string) => state.corrections.filter((c) => c.memoryId === memoryId), [state.corrections]);
  const resetDemo = useCallback(() => setState(buildDemoState()), []);

  const value = useMemo<DataContextValue>(
    () => ({
      ...state,
      hydrated,
      getOrder,
      activeOrders,
      deliveredOrders,
      memoryFor,
      getMemory,
      updateOrder,
      setOrderStatus,
      saveCall,
      confirmMatch,
      saveCorrection,
      correctionsFor,
      resetDemo,
    }),
    [state, hydrated, getOrder, activeOrders, deliveredOrders, memoryFor, getMemory, updateOrder, setOrderStatus, saveCall, confirmMatch, saveCorrection, correctionsFor, resetDemo],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData must be used inside DataProvider');
  return v;
}
