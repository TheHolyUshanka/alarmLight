import { createAudioPlayer } from 'expo-audio';

let player: ReturnType<typeof createAudioPlayer> | null = null;

/** Web and iOS. Android uses the same alarm stream as the lock-screen service. */
export function previewAlarm(percent: number | null, _tone?: string) {
  if (percent === null) {
    player?.pause();
    player?.remove();
    player = null;
    return;
  }
  if (player) {
    player.volume = percent / 100;
    return;
  }
  player = createAudioPlayer(require('../../assets/audio/violet_city.mp3'));
  player.loop = true;
  player.volume = percent / 100;
  player.play();
}
