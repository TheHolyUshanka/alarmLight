import { UserVisibleError } from '@shared/errors';
import { isElgatoLight, readElgatoInfo } from './elgato';
import { readHueBridge } from './hue';
import type { ElgatoDraft, HueBridgeDraft } from '../types';

const ELGATO_PORT = 9123;
const HUE_PORT = 80;

export type IdentifiedDevice = ({ kind: 'elgato' } & ElgatoDraft) | ({ kind: 'hue' } & HueBridgeDraft);

export async function identifyAddress(ip: string): Promise<IdentifiedDevice> {
  const elgato = await readElgatoInfo(ip, ELGATO_PORT).catch(() => null);

  if (elgato && isElgatoLight(elgato)) {
    return {
      kind: 'elgato',
      name: elgato.name,
      model: elgato.productName,
      ip,
      port: ELGATO_PORT,
      serialNumber: elgato.serialNumber,
    };
  }

  try {
    const bridge = await readHueBridge(ip, HUE_PORT);
    return { kind: 'hue', id: bridge.id, name: bridge.name, ip, port: HUE_PORT };
  } catch {
    if (elgato) throw new UserVisibleError('That address is an Elgato device, but not a light.');
    throw new UserVisibleError(
      'Nothing answered at that address. Check the IP and that this phone is on the same Wi-Fi.',
    );
  }
}
