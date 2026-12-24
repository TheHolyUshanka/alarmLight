import { reportError } from '@shared/errors';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getLightRamp } from '@storage/alarmRepository';
import { patchLightRamp } from '@features/alarm/services/planChanges';
import { DEFAULT_LIGHT_RAMP, type LightRampSettings } from '../rampSettings';

export function useLightRamp() {
  const [ramp, setRamp] = useState<LightRampSettings>(DEFAULT_LIGHT_RAMP);
  const [loaded, setLoaded] = useState(false);
  const current = useRef(DEFAULT_LIGHT_RAMP);

  useEffect(() => {
    let cancelled = false;
    getLightRamp()
      .then((saved) => {
        if (cancelled) return;
        current.current = saved;
        setRamp(saved);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) reportError('alarm', 'Could not load alarm settings.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateRamp = useCallback(
    (patch: Partial<LightRampSettings>) => {
      if (!loaded) return;
      const next = { ...current.current, ...patch };
      current.current = next;
      setRamp(next);
      void patchLightRamp(patch)
        .then((saved) => {
          // A later drag may already have published a newer optimistic value.
          if (current.current !== next) return;
          current.current = saved;
          setRamp(saved);
        })
        .catch(() => reportError('alarm', 'Could not save alarm settings.'));
    },
    [loaded],
  );

  return { ramp, loaded, updateRamp };
}
