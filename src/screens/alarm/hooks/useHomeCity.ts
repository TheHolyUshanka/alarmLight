import { useCallback, useEffect, useState } from 'react';

import Database from '../../../../handlers/Database';
import type { HomeCity } from '../homeCity';

export function useHomeCity() {
  const [city, setCityState] = useState<HomeCity | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Database.getHomeCity().then((saved) => {
      if (cancelled) return;
      setCityState(saved);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setCity = useCallback((next: HomeCity) => {
    setCityState(next);
    void Database.setHomeCity(next);
  }, []);

  return { city, loaded, setCity };
}
