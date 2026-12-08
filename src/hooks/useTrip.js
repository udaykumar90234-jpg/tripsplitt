import { useCallback, useEffect, useRef, useState } from 'react';
import { getBundle, subscribe } from '../services/tripService.js';

/** Loads a whole trip (members, stops, expenses, activity) and refreshes it live when anyone changes it. */
export function useTripData(tripId) {
  const [state, setState] = useState({ loading: true });
  const alive = useRef(true);
  const load = useCallback(async () => {
    try {
      const b = await getBundle(tripId);
      if (alive.current) setState({ loading: false, ...b });
    } catch (e) {
      if (alive.current) setState({ loading: false, error: e.message });
    }
  }, [tripId]);
  useEffect(() => {
    alive.current = true;
    setState({ loading: true });
    load();
    const off = subscribe(tripId, load);
    return () => {
      alive.current = false;
      off();
    };
  }, [tripId, load]);
  return { ...state, reload: load };
}
