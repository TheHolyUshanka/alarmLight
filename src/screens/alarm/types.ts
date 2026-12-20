import type { MinutesOfDay } from '../../utils/time';

export type ScheduleHandle = 'bedtime' | 'wakeUp';

export type SleepSchedule = Record<ScheduleHandle, MinutesOfDay>;

export type SunTimes = {
  sunset: MinutesOfDay;
  sunrise: MinutesOfDay;
};

export const SCHEDULE_HANDLE_LABELS: Record<ScheduleHandle, string> = {
  bedtime: 'Bedtime',
  wakeUp: 'Wake up',
};
