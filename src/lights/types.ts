export type LightSnapshot = {
  on: boolean;
  /** 0–100 */
  brightness: number;
  /** Color temperature in kelvin, when the light is in white mode. */
  kelvin: number | null;
  /** Selected lights disagree about color temperature. */
  temperatureMixed: boolean;
  reachable: boolean;
};

export type LightPatch = {
  on?: boolean;
  brightness?: number;
  /** White balance in kelvin. */
  kelvin?: number;
};

export type SavedElgato = {
  id: string;
  kind: 'elgato';
  name: string;
  ip: string;
  port: number;
  serialNumber: string | null;
  model: string | null;
};

export type SavedHueRoom = {
  id: string;
  kind: 'hue-room';
  name: string;
  bridgeId: string;
  groupId: string;
  groupKind: 'room' | 'zone';
};

export type SavedHueSelection = {
  id: string;
  kind: 'hue-selection';
  name: string;
  bridgeId: string;
  lightIds: string[];
};

export type SavedTarget = SavedElgato | SavedHueRoom | SavedHueSelection;

export type HueBridgeRecord = {
  id: string;
  name: string;
  ip: string;
  port: number;
  username: string;
};

export type HueBridgeDraft = Omit<HueBridgeRecord, 'username'>;

export type ElgatoDraft = {
  name: string;
  model: string | null;
  ip: string;
  port: number;
  serialNumber: string | null;
};

export type TargetStatus =
  | { phase: 'loading' }
  | { phase: 'ready'; snapshot: LightSnapshot }
  | { phase: 'error'; message: string };

export function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function sameBridgeId(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase();
}

export function isHueTarget(target: SavedTarget): target is SavedHueRoom | SavedHueSelection {
  return target.kind !== 'elgato';
}
