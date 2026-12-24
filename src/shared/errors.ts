import { Alert } from 'react-native';

const titles = { alarm: 'Alarm', lights: 'Lights', noise: 'White Noise', nap: 'Nap', preferences: 'Settings' };

/** Only pass user-safe descriptions to the UI. Raw HTTP errors can contain
 * bridge credentials. Background failures use inline status or one retry banner. */
export function reportError(area: keyof typeof titles, message: string) {
  Alert.alert(titles[area], message);
}

/** Only locally authored messages may pass through to inline status text.
 * Unexpected errors, including untrusted bridge responses, use the caller's fallback. */
export class UserVisibleError extends Error {}

export function errorMessage(error: unknown, fallback: string) {
  return error instanceof UserVisibleError ? error.message : fallback;
}
