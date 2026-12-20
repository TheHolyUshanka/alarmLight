import { useCallback, useEffect, useRef, useState } from 'react';

import Database from '../../../../handlers/Database';
import { DEFAULT_LIGHT_RAMP, type LightRampSettings } from '../rampSettings';

export function useLightRamp() {
  const [ramp, setRamp] = useState<LightRampSettings>(DEFAULT_LIGHT_RAMP);
  const [loaded, setLoaded] = useState(false);
  const edited = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Database.getLightRamp().then((saved) => {
      if (cancelled) return;
      setRamp((current) => (edited.current ? current : saved));
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateRamp = useCallback((patch: Partial<LightRampSettings>) => {
    edited.current = true;
    setRamp((previous) => {
      const next = { ...previous, ...patch };
      void Database.setLightRamp(next);
      return next;
    });
  }, []);

  return { ramp, loaded, updateRamp };
}
