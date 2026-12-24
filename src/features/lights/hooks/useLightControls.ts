import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { reportError } from '@shared/errors';
import { readTargets, writeGroup } from '../services/targets';
import type { HueBridgeRecord, LightPatch, SavedTarget, TargetStatus } from '../types';
import { applyPatch, closestKelvin, combineLightSnapshots } from '../services/units';

function mergeStatuses(
  current: Record<string, TargetStatus>,
  next: Record<string, TargetStatus>,
  heldIds: Set<string>,
): Record<string, TargetStatus> {
  const merged = { ...next };
  for (const id of heldIds) {
    const existing = current[id];
    if (existing) merged[id] = existing;
  }
  return merged;
}

/** Coordinate the group control, card edits and the polling loop. Each local
 * edit invalidates older reads. Never replace a held slider value with a poll. */
export function useLightControls(targets: SavedTarget[] | null, bridges: HueBridgeRecord[], focused: boolean) {
  const [statuses, setStatuses] = useState<Record<string, TargetStatus>>({});
  const [groupBusy, setGroupBusy] = useState(false);
  const polling = useRef(false);
  const held = useRef(new Set<string>());
  const request = useRef(0);

  const snapshots = (targets ?? []).flatMap((target) => {
    const status = statuses[target.id];
    return status?.phase === 'ready' ? [status.snapshot] : [];
  });
  const group = combineLightSnapshots(snapshots);
  const mixed =
    snapshots.some((s) => s.on !== group.on || s.brightness !== group.brightness) || group.temperatureMixed;

  const changeAll = async (patch: LightPatch) => {
    if (!targets?.length || groupBusy || held.current.size) return;
    request.current += 1;
    setGroupBusy(true);
    for (const target of targets) held.current.add(target.id);
    setStatuses((current) => {
      const next = { ...current };
      for (const target of targets) {
        const status = next[target.id];
        if (status?.phase !== 'ready') continue;
        const kelvin = patch.kelvin === undefined ? undefined : closestKelvin(patch.kelvin, target.kind);
        next[target.id] = { phase: 'ready', snapshot: applyPatch(status.snapshot, { ...patch, kelvin }) };
      }
      return next;
    });

    try {
      const next = await writeGroup(targets, bridges, patch);
      request.current += 1;
      setStatuses((current) => ({ ...current, ...next }));
    } catch {
      reportError('lights', 'Could not update all lights.');
    } finally {
      for (const target of targets) held.current.delete(target.id);
      setGroupBusy(false);
    }
  };

  const refresh = useCallback(async () => {
    if (!targets?.length || polling.current || held.current.size || AppState.currentState === 'background') return;
    polling.current = true;
    const ticket = ++request.current;
    try {
      const next = await readTargets(targets, bridges);
      if (ticket === request.current) setStatuses((current) => mergeStatuses(current, next, held.current));
    } catch {
      // The timer retries without interrupting the user with a dialog on every poll.
      if (ticket === request.current)
        setStatuses(
          Object.fromEntries(
            targets.map(({ id }) => [id, { phase: 'error', message: 'Could not refresh this light.' }]),
          ),
        );
    } finally {
      polling.current = false;
    }
  }, [bridges, targets]);

  useEffect(() => {
    if (!focused) return undefined;
    void refresh();
    const timer = setInterval(() => {
      void refresh();
    }, 5000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      request.current += 1;
      clearInterval(timer);
      sub.remove();
    };
  }, [focused, refresh]);

  function onStatus(id: string, status: TargetStatus) {
    setStatuses((current) => ({ ...current, [id]: status }));
  }
  function onHold(id: string, isHeld: boolean) {
    if (isHeld) {
      request.current += 1;
      held.current.add(id);
    } else held.current.delete(id);
  }
  return { statuses, group, mixed, groupBusy, changeAll, refresh, onStatus, onHold };
}
