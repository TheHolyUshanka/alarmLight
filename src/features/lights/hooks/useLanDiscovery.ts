import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { isElgatoLight, readElgatoInfo, type ElgatoInfo } from '../services/elgato';
import { createLanScanner } from '../services/lanScanner';
import type { HueBridgeRecord, SavedTarget } from '../types';
import { sameBridgeId } from '../types';

export type DiscoveredElgato = {
  key: string;
  name: string;
  model: string | null;
  ip: string;
  port: number;
  serialNumber: string | null;
  confirmedLight: boolean;
};

export type DiscoveredHue = {
  key: string;
  name: string;
  ip: string;
  port: number;
  bridgeId: string | null;
};

export type LanDiscovery = {
  elgato: DiscoveredElgato[];
  hue: DiscoveredHue[];
  scanning: boolean;
  error: string | null;
};

type DiscoveredService = {
  name: string;
  port: number;
  addresses: string[];
  ipv4: string[];
  txt: Record<string, string>;
};

type ScanError = {
  code?: number | string;
  message?: string;
};

type Probe =
  { state: 'pending' } | { state: 'ready'; info: ElgatoInfo } | { state: 'hidden' } | { state: 'failed' };

function ipv4Of(service: DiscoveredService): string | null {
  return service.ipv4[0] ?? service.addresses.find((address) => /^\d{1,3}(\.\d{1,3}){3}$/.test(address)) ?? null;
}

function txtValue(txt: Record<string, string>, key: string): string | null {
  const found = Object.entries(txt).find(([name]) => name.toLowerCase() === key.toLowerCase());
  const value = found?.[1]?.trim();
  return value ? value : null;
}

function scannerUnavailableMessage(caught?: unknown): string {
  if (Platform.OS === 'web') {
    return 'Network scanning is not available in the browser. You can still add a light by its IP address.';
  }
  const message = caught instanceof Error ? caught.message : '';
  if (message.includes('native module not found')) {
    return 'Scanning needs a new build of the app. You can still add a light by its IP address.';
  }
  return 'The network scan failed. You can still add a light by its IP address.';
}

function scanErrorMessage(error: ScanError): string | null {
  if (error.code === 'TIMEOUT') return null;
  const message = error.message ?? '';
  if (message.includes('native module not found')) {
    return 'Scanning needs a new build of the app. You can still add a light by its IP address.';
  }
  if (error.code === -65570 || /local network|permission|denied/i.test(message)) {
    return 'Local network access is off. Enable it for alarmLight in system settings, or enter an IP address.';
  }
  return 'The network scan failed. You can still add a light by its IP address.';
}

function dedupeBy<T>(items: T[], keyOf: (item: T) => string): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    const key = keyOf(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

export function reconcileSavedDevices(
  targets: SavedTarget[],
  bridges: HueBridgeRecord[],
  elgato: DiscoveredElgato[],
  hue: DiscoveredHue[],
): { targets: SavedTarget[]; bridges: HueBridgeRecord[]; targetsChanged: boolean; bridgesChanged: boolean } {
  let targetsChanged = false;
  const nextTargets = targets.map((target) => {
    if (target.kind !== 'elgato' || !target.serialNumber) return target;
    const found = elgato.find((device) => device.serialNumber === target.serialNumber);
    if (!found || (found.ip === target.ip && found.port === target.port)) return target;
    targetsChanged = true;
    return { ...target, ip: found.ip, port: found.port };
  });

  let bridgesChanged = false;
  const nextBridges = bridges.map((bridge) => {
    const found = hue.find((device) => device.bridgeId && sameBridgeId(device.bridgeId, bridge.id));
    if (!found || (found.ip === bridge.ip && found.port === bridge.port)) return bridge;
    bridgesChanged = true;
    return { ...bridge, ip: found.ip, port: found.port };
  });

  return {
    targets: targetsChanged ? nextTargets : targets,
    bridges: bridgesChanged ? nextBridges : bridges,
    targetsChanged,
    bridgesChanged,
  };
}

/**
 * Keep discovery scoped to the focused lights tab. Scanning finds candidates. Reconciliation
 * updates only previously paired devices with a matching identity.
 */
export function useLanDiscovery(enabled: boolean): LanDiscovery {
  const [elgatoServices, setElgatoServices] = useState<Record<string, DiscoveredService>>({});
  const [hueServices, setHueServices] = useState<Record<string, DiscoveredService>>({});
  const [probes, setProbes] = useState<Record<string, Probe>>({});
  const [elgatoScanning, setElgatoScanning] = useState(false);
  const [hueScanning, setHueScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const probed = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) return undefined;

    let elgato: NonNullable<ReturnType<typeof createLanScanner>>;
    let hue: NonNullable<ReturnType<typeof createLanScanner>>;
    try {
      const nextElgato = createLanScanner();
      const nextHue = createLanScanner();
      if (!nextElgato || !nextHue) {
        setError(scannerUnavailableMessage());
        return undefined;
      }
      elgato = nextElgato;
      hue = nextHue;
    } catch (caught) {
      setError(scannerUnavailableMessage(caught));
      return undefined;
    }

    const remember = (setter: typeof setElgatoServices) => (service: DiscoveredService) => {
      setter((current) => ({ ...current, [service.name]: service }));
    };
    const forget = (setter: typeof setElgatoServices) => (name: string) => {
      setter((current) => {
        if (!current[name]) return current;
        const next = { ...current };
        delete next[name];
        return next;
      });
    };
    const noteError = (scanError: ScanError) => {
      const message = scanErrorMessage(scanError);
      if (message) setError(message);
    };

    elgato.on('start', () => {
      setElgatoScanning(true);
      setElgatoServices({});
    });
    elgato.on('stop', () => setElgatoScanning(false));
    elgato.on('resolved', remember(setElgatoServices));
    elgato.on('remove', forget(setElgatoServices));
    elgato.on('error', noteError);

    hue.on('start', () => {
      setHueScanning(true);
      setHueServices({});
    });
    hue.on('stop', () => setHueScanning(false));
    hue.on('resolved', remember(setHueServices));
    hue.on('remove', forget(setHueServices));
    hue.on('error', noteError);

    try {
      setError(null);
      elgato.scan({ type: 'elg', protocol: 'tcp', domain: 'local.' });
      hue.scan({ type: 'hue', protocol: 'tcp', domain: 'local.' });
    } catch (caught) {
      setError(scannerUnavailableMessage(caught));
    }

    return () => {
      try {
        elgato.stop();
        hue.stop();
      } catch {
        // The scan may already have stopped.
      }
      elgato.removeDeviceListeners();
      hue.removeDeviceListeners();
      setElgatoScanning(false);
      setHueScanning(false);
    };
  }, [enabled]);

  useEffect(() => {
    for (const service of Object.values(elgatoServices)) {
      const ip = ipv4Of(service);
      const port = service.port || 9123;
      const probeKey = `${ip}:${port}`;
      if (!ip || probed.current.has(probeKey)) continue;
      probed.current.add(probeKey);
      setProbes((current) => ({ ...current, [probeKey]: { state: 'pending' } }));
      readElgatoInfo(ip, port)
        .then((info) => {
          setProbes((current) => ({
            ...current,
            [probeKey]: isElgatoLight(info) ? { state: 'ready', info } : { state: 'hidden' },
          }));
        })
        .catch(() => {
          setProbes((current) => ({ ...current, [probeKey]: { state: 'failed' } }));
        });
    }
  }, [elgatoServices]);

  const elgato = useMemo(() => {
    const devices = Object.values(elgatoServices).flatMap((service) => {
      const ip = ipv4Of(service);
      if (!ip) return [];
      const port = service.port || 9123;
      const probe = probes[`${ip}:${port}`];
      if (probe?.state === 'hidden') return [];
      const info = probe?.state === 'ready' ? probe.info : null;
      const device: DiscoveredElgato = {
        key: `elgato:${ip}:${port}`,
        name: info?.name ?? service.name,
        model: info?.productName ?? txtValue(service.txt, 'md'),
        ip,
        port,
        serialNumber: info?.serialNumber ?? null,
        confirmedLight: probe?.state === 'ready',
      };
      return [device];
    });
    return dedupeBy(devices, (device) => device.key).sort((left, right) => left.name.localeCompare(right.name));
  }, [elgatoServices, probes]);

  const hue = useMemo(() => {
    const devices = Object.values(hueServices).flatMap((service) => {
      const ip = ipv4Of(service);
      if (!ip) return [];
      const port = service.port === 443 || !service.port ? 80 : service.port;
      const device: DiscoveredHue = {
        key: `hue:${txtValue(service.txt, 'bridgeid') ?? ip}`,
        name: service.name || 'Hue Bridge',
        ip,
        port,
        bridgeId: txtValue(service.txt, 'bridgeid'),
      };
      return [device];
    });
    return dedupeBy(devices, (device) => device.key).sort((left, right) => left.name.localeCompare(right.name));
  }, [hueServices]);

  return {
    elgato,
    hue,
    scanning: enabled && (elgatoScanning || hueScanning),
    error,
  };
}
