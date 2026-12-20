import { useCallback, useEffect, useRef, useState } from 'react';

import Database from '../../../../handlers/Database';
import { holdAutomationUntil } from '../../../lights/alarmModule';
import { readTargets, writeTarget } from '../../../lights/targets';
import type { HueBridgeRecord, SavedTarget } from '../../../lights/types';
import { activeFadeEnd } from '../lightSchedule';
import type { LightRampSettings } from '../rampSettings';
import type { SleepSchedule } from '../types';

const REFRESH_MS = 5000;

function lightsForAlarm(targets: SavedTarget[], ids: string[]): SavedTarget[] {
  if (ids.length === 0) return targets;
  const chosen = new Set(ids);
  const selected = targets.filter((target) => chosen.has(target.id));
  return selected.length > 0 ? selected : targets;
}

async function loadLights(ids: string[]): Promise<{ targets: SavedTarget[]; bridges: HueBridgeRecord[] }> {
  const [saved, bridges] = await Promise.all([Database.getTargets(), Database.getHueBridges()]);
  return { targets: lightsForAlarm(saved, ids), bridges };
}

/** The Light button follows the bulbs chosen for the schedule, or every saved bulb when none are chosen. */
export function useAlarmLights(
  targetIds: string[],
  schedule: SleepSchedule,
  ramp: LightRampSettings,
  active: boolean,
) {
  const [lightsOn, setLightsOn] = useState(false);
  const writing = useRef(false);

  const refresh = useCallback(async () => {
    if (writing.current) return;
    try {
      const { targets, bridges } = await loadLights(targetIds);
      if (targets.length === 0) {
        setLightsOn(false);
        return;
      }
      const statuses = await readTargets(targets, bridges);
      const ready = targets.flatMap((target) => {
        const status = statuses[target.id];
        return status?.phase === 'ready' ? [status.snapshot] : [];
      });
      if (ready.length === 0) return;
      setLightsOn(ready.some((snapshot) => snapshot.on));
    } catch {
      // Keep the last known state when a bulb can't be reached.
    }
  }, [targetIds]);

  useEffect(() => {
    if (!active) return undefined;
    void refresh();
    const timer = setInterval(() => {
      void refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [active, refresh]);

  const toggleLights = useCallback(async () => {
    if (writing.current) return;
    writing.current = true;
    try {
      const { targets, bridges } = await loadLights(targetIds);
      if (targets.length === 0) return;
      const statuses = await readTargets(targets, bridges);
      const ready = targets.flatMap((target) => {
        const status = statuses[target.id];
        return status?.phase === 'ready' ? [status.snapshot] : [];
      });
      if (ready.length === 0) return;
      const nextOn = !ready.some((snapshot) => snapshot.on);
      setLightsOn(nextOn);

      // Let go of a fade already in progress before the write, so the next step cannot turn the bulbs back.
      const fadeEnd = activeFadeEnd(schedule.bedtime, schedule.wakeUp, ramp.dimDuration, ramp.brightenDuration);
      if (fadeEnd != null) {
        try {
          await holdAutomationUntil(fadeEnd);
        } catch {
          // The bulbs can still be switched. The morning alarm stays registered either way.
        }
      }

      await Promise.allSettled(targets.map((target) => writeTarget(target, bridges, { on: nextOn })));
      const confirmed = await readTargets(targets, bridges);
      const after = targets.flatMap((target) => {
        const status = confirmed[target.id];
        return status?.phase === 'ready' ? [status.snapshot] : [];
      });
      if (after.length > 0) setLightsOn(after.some((snapshot) => snapshot.on));
    } catch {
      // The next poll puts the button back to whatever the bulbs are actually doing.
    } finally {
      writing.current = false;
    }
  }, [ramp.brightenDuration, ramp.dimDuration, schedule.bedtime, schedule.wakeUp, targetIds]);

  return { lightsOn, toggleLights };
}
