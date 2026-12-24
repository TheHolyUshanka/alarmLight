import { useEffect, useRef, useState } from 'react';
import { watchNoise, setNoise, noisePlaying } from '@native/audio';
import { reportError } from '@shared/errors';
import { noiseDeadline, useNoiseSettings, type NoiseSettings } from './noiseSettings';

/**
 * Android owns playback and the stop timer. The hook sends preferences and reflects service
 * events, including pauses made on the lock screen.
 */
export function useWhiteNoise(wakeUp: number) {
  const { settings, save } = useNoiseSettings();
  const [playing, setPlaying] = useState(false);
  const started = useRef(0);

  useEffect(() => {
    let active = true;
    // A service event received during the initial read supersedes its older snapshot.
    let changed = false;
    const unsubscribe = watchNoise((value) => {
      changed = true;
      setPlaying(value);
    });
    void noisePlaying()
      .then((value: boolean) => {
        if (active && !changed) setPlaying(value);
      })
      .catch(() => {
        if (active && !changed) reportError('noise', 'Could not check playback.');
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  function update(next: NoiseSettings, start: number) {
    const end = start ? noiseDeadline(start, wakeUp, next.minutes) : 0;
    void setNoise(next.sound, next.volume, end).catch(() => reportError('noise', 'Could not change playback.'));
  }

  return {
    settings,
    playing,
    save(next: NoiseSettings) {
      save(next);
      if (playing) update(next, started.current || Date.now());
    },
    toggle() {
      started.current = playing ? 0 : Date.now();
      update(settings, started.current);
    },
  };
}
