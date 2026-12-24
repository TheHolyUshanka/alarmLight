/** The browser has no mDNS stack. Callers fall back to entering an IP address. */
export function createLanScanner(): null {
  return null;
}
