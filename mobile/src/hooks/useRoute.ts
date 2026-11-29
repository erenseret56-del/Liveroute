import { useCallback, useEffect, useRef, useState } from 'react';

import { describeError } from '@/services/api/client';
import { getRoute } from '@/services/maps/maps';
import type { LatLng, RouteResult } from '@/types';

/** Fetch a real route between two points. Never synthesises geometry on failure. */
export function useRoute(from: LatLng | null, to: LatLng | null) {
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);
  const key = from && to ? `${from.latitude.toFixed(5)},${from.longitude.toFixed(5)}>${to.latitude.toFixed(5)},${to.longitude.toFixed(5)}` : null;

  const load = useCallback(async () => {
    if (!from || !to) return;
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const r = await getRoute(from, to);
      if (id === reqId.current) setRoute(r);
    } catch (e) {
      if (id === reqId.current) {
        setRoute(null);
        setError(describeError(e));
      }
    } finally {
      if (id === reqId.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  return { route, loading, error, retry: load };
}
