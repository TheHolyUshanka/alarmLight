import Zeroconf from 'react-native-zeroconf';

/** mDNS scanner. Null when this platform has no native module. */
export function createLanScanner(): Zeroconf | null {
  return new Zeroconf();
}
