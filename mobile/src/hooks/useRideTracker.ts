/**
 * Tracks the agent's progress along a real route.
 * Position comes from live GPS, or — for single-device demos — from a clearly
 * labelled simulation that moves along the real route geometry.
 */
import { useEffect, useMemo, useRef, useState } from 'react';

import { useWatchLocation } from '@/hooks/useCurrentLocation';
import { cumulativeDistances, haversine, pointAlong, progressAlong } from '@/services/maps/geo';
import type { LatLng, RouteResult, RouteStep } from '@/types';

export type PositionMode = 'simulated' | 'gps';
export const ARRIVAL_RADIUS_M = 200;

export function useRideTracker(route: RouteResult | null, destination: LatLng | null, mode: PositionMode, running: boolean, speedKmh: number) {
  const cum = useMemo(() => (route ? cumulativeDistances(route.coordinates) : []), [route]);
  const total = cum.length ? cum[cum.length - 1] : 0;
  const [simMeters, setSimMeters] = useState(0);
  const gps = useWatchLocation(mode === 'gps');
  const last = useRef(0);

  useEffect(() => {
    setSimMeters(0);
  }, [route]);

  useEffect(() => {
    if (mode !== 'simulated' || !running || !route) return;
    last.current = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      const dt = (now - last.current) / 1000;
      last.current = now;
      setSimMeters((m) => Math.min(total, m + (speedKmh / 3.6) * dt));
    }, 400);
    return () => clearInterval(t);
  }, [mode, running, route, speedKmh, total]);

  const position: LatLng | null = useMemo(() => {
    if (!route || !route.coordinates.length) return mode === 'gps' ? gps.coordinate : null;
    if (mode === 'gps') return gps.coordinate;
    return pointAlong(route.coordinates, cum, simMeters).point;
  }, [route, cum, simMeters, mode, gps.coordinate]);

  const progressMeters = useMemo(() => {
    if (!route || !position) return 0;
    if (mode === 'simulated') return simMeters;
    return progressAlong(route.coordinates, cum, position);
  }, [route, position, mode, simMeters, cum]);

  const remainingMeters = route ? Math.max(0, total - progressMeters) : destination && position ? haversine(position, destination) : null;
  const remainingSeconds = route && total > 0 ? route.durationSeconds * (remainingMeters! / total) : null;
  const directDistance = destination && position ? haversine(position, destination) : null;

  // Next maneuver = first step whose location lies ahead of current progress.
  const { nextStep, metersToNextStep, stepIndex } = (() => {
    if (!route) return { nextStep: null as RouteStep | null, metersToNextStep: null as number | null, stepIndex: -1 };
    for (let i = 1; i < route.steps.length; i++) {
      const s = route.steps[i];
      const at = progressAlong(route.coordinates, cum, s.location);
      if (at > progressMeters + 8) return { nextStep: s, metersToNextStep: at - progressMeters, stepIndex: i };
    }
    const lastStep = route.steps[route.steps.length - 1] ?? null;
    return { nextStep: lastStep, metersToNextStep: remainingMeters, stepIndex: route.steps.length - 1 };
  })();

  const withinArrival = (directDistance ?? Infinity) <= ARRIVAL_RADIUS_M || (remainingMeters ?? Infinity) <= ARRIVAL_RADIUS_M;
  const arrived = (remainingMeters ?? Infinity) <= 15;

  return {
    position,
    progressMeters,
    progress: total ? progressMeters / total : 0,
    totalMeters: total,
    remainingMeters,
    remainingSeconds,
    nextStep,
    metersToNextStep,
    stepIndex,
    withinArrival,
    arrived,
    gpsStatus: gps.status,
    jumpTo: (fraction: number) => setSimMeters(Math.max(0, Math.min(total, total * fraction))),
  };
}
