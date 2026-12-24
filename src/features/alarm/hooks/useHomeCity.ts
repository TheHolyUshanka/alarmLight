import { reportError } from '@shared/errors';
import { useCallback, useEffect, useState } from 'react';

import { getHomeCity, setHomeCity } from '@storage/preferencesRepository';
import type { HomeCity } from '../homeCity';

export function useHomeCity() {
  const [city, setCityState] = useState<HomeCity | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getHomeCity()
      .then((saved) => {
        if (cancelled) return;
        setCityState(saved);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) reportError('preferences', 'Could not load your home city.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setCity = useCallback((next: HomeCity) => {
    setCityState(next);
    void setHomeCity(next).catch(() => reportError('preferences', 'Could not save your home city.'));
  }, []);

  return { city, loaded, setCity };
}
