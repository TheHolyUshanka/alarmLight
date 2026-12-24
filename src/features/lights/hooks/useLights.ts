import { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { reportError } from '@shared/errors';
import { getTargets } from '@storage/lightRepository';
import { getHueBridges } from '@storage/bridgeRepository';
import { removeTarget, updateAddresses } from '@features/alarm/services/planChanges';
import { reconcileSavedDevices, useLanDiscovery } from './useLanDiscovery';
import type { SavedTarget, HueBridgeRecord } from '../types';

/** Saved targets are the source of truth. Discovery may only update addresses
 * of known devices. The repository checks again in case a removal won the race. */
export function useLights() {
  const focused = useIsFocused();
  const discovery = useLanDiscovery(focused);
  const [targets, setTargets] = useState<SavedTarget[] | null>(null);
  const [bridges, setBridges] = useState<HueBridgeRecord[]>([]);
  useEffect(() => {
    let cancelled = false;
    Promise.all([getTargets(), getHueBridges()])
      .then(([nextTargets, nextBridges]) => {
        if (cancelled) return;
        setTargets(nextTargets);
        setBridges(nextBridges);
      })
      .catch(() => {
        if (!cancelled) reportError('lights', 'Could not load saved lights.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!targets) return;
    const next = reconcileSavedDevices(targets, bridges, discovery.elgato, discovery.hue);
    if (!next.targetsChanged && !next.bridgesChanged) return;
    if (next.targetsChanged) setTargets(next.targets);
    if (next.bridgesChanged) setBridges(next.bridges);
    void updateAddresses(
      next.targets.filter((target, i) => target !== targets[i]),
      next.bridges.filter((bridge, i) => bridge !== bridges[i]),
    ).catch(() => reportError('lights', 'Could not save updated device addresses.'));
  }, [bridges, discovery.elgato, discovery.hue, targets]);

  async function disconnectTarget(id: string) {
    try {
      setTargets(await removeTarget(id));
    } catch {
      reportError('lights', 'Could not remove this light.');
    }
  }
  return { focused, discovery, targets, bridges, setTargets, setBridges, disconnectTarget };
}
