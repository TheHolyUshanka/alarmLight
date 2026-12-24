import { reportError } from '@shared/errors';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useNoiseSettings, noiseDeadline } from './noiseSettings';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

const tracks = {
  Rain: require('../../../assets/noise/rain.mp3'),
  Ocean: require('../../../assets/noise/ocean.mp3'),
  Wind: require('../../../assets/noise/wind.mp3'),
  'White noise': require('../../../assets/noise/white.mp3'),
};
export function useWhiteNoise(wakeUp: number) {
  const { settings, save } = useNoiseSettings();
  const [started, setStarted] = useState<number | null>(null);
  const player = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const { sound, volume, minutes } = settings;

  useEffect(() => {
    if (started === null) return;
    let active = true;
    async function play() {
      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          shouldPlayInBackground: true,
          playsInSilentMode: true,
          interruptionMode: 'doNotMix',
        });
      }
      if (!active) return;
      const audio = createAudioPlayer(tracks[sound]);
      player.current = audio;
      audio.volume = level.current / 100;
      audio.loop = true;
      if (Platform.OS !== 'web') audio.setActiveForLockScreen(true, { title: sound, artist: 'alarmLight' });
      audio.play();
    }
    void play().catch(() => {
      if (!active) return;
      setStarted(null);
      reportError('noise', 'Could not play this sound.');
    });
    return () => {
      active = false;
      const audio = player.current;
      player.current = null;
      if (!audio) return;
      audio.pause();
      if (Platform.OS !== 'web') audio.clearLockScreenControls();
      audio.remove();
    };
  }, [sound, started]);

  const level = useRef(volume);
  level.current = volume;
  useEffect(() => {
    if (player.current) player.current.volume = volume / 100;
  }, [volume]);

  useEffect(() => {
    if (started === null) return;
    const end = noiseDeadline(started, wakeUp, minutes);
    const timer = setTimeout(() => setStarted(null), Math.max(0, end - Date.now()));
    return () => clearTimeout(timer);
  }, [minutes, started, wakeUp]);

  return {
    settings,
    save,
    playing: started !== null,
    toggle: () => setStarted(started === null ? Date.now() : null),
  };
}
