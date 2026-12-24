import { useState, useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { getTargets } from '@storage/lightRepository';
import type { SavedTarget } from '@features/lights/types';
import { previewAlarm } from '@native/alarmPreview';
import type { LightRampSettings } from '@features/alarm/rampSettings';
import { reportError } from '@shared/errors';

/** The sheet stays mounted when hidden. Reset its navigation and end any
 * slider preview on close, interruption or handoff to the sound picker. */
export function useAlarmSettings(
  visible: boolean,
  onClose: () => void,
  ramp: LightRampSettings,
  onChange: (patch: Partial<LightRampSettings>) => void,
) {
  const [targets, setTargets] = useState<SavedTarget[]>([]);
  const [page, setPage] = useState<'main' | 'city' | 'lights' | 'noise' | 'sound'>('main');
  const back = () => (page === 'main' ? onClose() : setPage('main'));
  const overlay = page === 'noise' || page === 'sound';
  const selectedCount = targets.filter((target) => ramp.targetIds.includes(target.id)).length;

  useEffect(() => {
    if (!visible || page !== 'main') return;
    const stop = () => previewAlarm(null);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') stop();
    });
    const blur = Platform.OS === 'android' ? AppState.addEventListener('blur', stop) : null;
    if (Platform.OS === 'web') window.addEventListener('blur', stop);
    return () => {
      subscription.remove();
      blur?.remove();
      if (Platform.OS === 'web') window.removeEventListener('blur', stop);
      stop();
    };
  }, [visible, page]);

  useEffect(() => {
    if (!visible) {
      setPage('main');
      return;
    }
    let cancelled = false;
    getTargets()
      .then((saved) => {
        if (!cancelled) setTargets(saved);
      })
      .catch(() => {
        if (!cancelled) reportError('lights', 'Could not load alarm lights.');
      });
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const toggleTarget = (id: string) => {
    const targetIds = ramp.targetIds.includes(id)
      ? ramp.targetIds.filter((item) => item !== id)
      : [...ramp.targetIds, id];
    onChange({ targetIds });
  };

  return { targets, page, setPage, back, overlay, selectedCount, toggleTarget };
}
