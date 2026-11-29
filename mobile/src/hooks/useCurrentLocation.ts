import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { LatLng } from '@/types';

export type LocationStatus = 'idle' | 'loading' | 'ready' | 'denied' | 'unavailable' | 'error';

export async function getLocationPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  try {
    const p = await Location.getForegroundPermissionsAsync();
    return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'undetermined';
  }
}

/** One-shot current location with explicit permission states. */
export function useCurrentLocation(auto = true) {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [coordinate, setCoordinate] = useState<LatLng | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const request = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setStatus('denied');
        return null;
      }
      const enabled = await Location.hasServicesEnabledAsync().catch(() => true);
      if (!enabled) {
        setStatus('unavailable');
        return null;
      }
      const pos = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('Location request timed out.')), 15000)),
      ]);
      const c = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setCoordinate(c);
      setAccuracy(pos.coords.accuracy ?? null);
      setStatus('ready');
      return { coordinate: c, accuracy: pos.coords.accuracy ?? null };
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not get your location.');
      setStatus('error');
      return null;
    }
  }, []);

  useEffect(() => {
    if (auto) request();
  }, [auto, request]);

  return { status, coordinate, accuracy, error, request };
}

/** Continuous GPS updates (agent navigation). */
export function useWatchLocation(enabled: boolean) {
  const [coordinate, setCoordinate] = useState<LatLng | null>(null);
  const [status, setStatus] = useState<LocationStatus>('idle');
  const sub = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!enabled) return;
    (async () => {
      setStatus('loading');
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) {
          setStatus('denied');
          return;
        }
        sub.current = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5, timeInterval: 2000 },
          (pos) => {
            if (cancelled) return;
            setCoordinate({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
            setStatus('ready');
          },
        );
      } catch {
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
      sub.current?.remove();
      sub.current = null;
    };
  }, [enabled]);

  return { coordinate, status };
}
