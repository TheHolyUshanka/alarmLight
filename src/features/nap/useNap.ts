import config from '@shared/alarmConfig.json';
import { reportError } from '@shared/errors';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { checkWakeAlarm, napDeadline, openWakeSettings, setNap } from '@native/alarm';
import { syncNativePlan } from '@features/alarm/services/syncNativePlan';
import { durationBetween, padTwoDigits } from '@shared/utils/time';
import { requestAlarmNotificationPermission, wakeGuidance } from '@features/alarm/alarmPermissions';
import type { SleepSchedule } from '@features/alarm/types';

export function napLimit(schedule: SleepSchedule, now: Date) {
  const minute = now.getHours() * 60 + now.getMinutes();
  return durationBetween(schedule.wakeUp, minute) < durationBetween(schedule.wakeUp, schedule.bedtime)
    ? config.MAX_NAP_MINUTES
    : 0;
}

function countdown(seconds: number) {
  const h = Math.floor(seconds / 3600);
  return (h ? h + ':' : '') + padTwoDigits(Math.floor(seconds / 60) % 60) + ':' + padTwoDigits(seconds % 60);
}

/**
 * Android owns the deadline. The hook refreshes on resume and renders a countdown only during a
 * nap. A nap can cross bedtime if it began before it.
 */
export function useNap(schedule: SleepSchedule, volume: number) {
  const [picker, setPicker] = useState(false);
  const [end, setEnd] = useState(0);
  const [now, setNow] = useState(Date.now);
  const busy = useRef(false);
  const limit = napLimit(schedule, new Date(now));
  const seconds = Math.max(0, Math.ceil((end - now) / 1000));

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const deadline = await napDeadline().catch(() => 0);
      if (active && !busy.current) {
        setEnd(deadline);
        setNow(Date.now());
      }
    };
    void refresh();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      active = false;
      listener.remove();
    };
  }, []);

  useEffect(() => {
    // The disabled state changes only at the two daily boundaries.
    const next = new Date(now);
    const boundary = limit ? schedule.bedtime : schedule.wakeUp;
    next.setHours(Math.floor(boundary / 60), boundary % 60, 0, 0);
    if (next.getTime() <= now) next.setDate(next.getDate() + 1);
    const delay = seconds ? Math.min(1000, end - now) : next.getTime() - now;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(1, delay));
    return () => clearTimeout(timer);
  }, [seconds, end, now, limit, schedule.bedtime, schedule.wakeUp]);

  useEffect(() => {
    if (!limit) setPicker(false);
  }, [limit]);

  async function change(minutes: number) {
    if (busy.current) return;
    busy.current = true;
    setPicker(false);
    try {
      if (minutes > 0) {
        await requestAlarmNotificationPermission();
        const status = await checkWakeAlarm(volume);
        if (status !== 'ready') {
          const { text, settings } = wakeGuidance[status];
          if (Platform.OS === 'web') window.alert(text);
          else
            Alert.alert(
              'Nap unavailable',
              text,
              settings
                ? [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: settings,
                      onPress: () =>
                        void openWakeSettings(status)?.catch(() =>
                          reportError('nap', 'Could not open Android settings.'),
                        ),
                    },
                  ]
                : undefined,
            );
          return;
        }
        await syncNativePlan();
        if (minutes > napLimit(schedule, new Date())) {
          Alert.alert('Nap unavailable', 'You can start a nap between wake-up and bedtime.');
          return;
        }
      }
      setEnd(await setNap(minutes));
      setNow(Date.now());
    } catch {
      reportError('nap', 'Could not update the nap. Check that the latest Android build is installed.');
    } finally {
      busy.current = false;
    }
  }

  return {
    picker,
    limit,
    label: seconds ? countdown(seconds) : null,
    toggle: () => (seconds ? void change(0) : setPicker(true)),
    close: () => setPicker(false),
    select: change,
  };
}
