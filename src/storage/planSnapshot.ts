import { getLightRamp, getSleepSchedule } from './alarmRepository';
import { getTargets } from './lightRepository';
import { storedBridges } from './bridgeRepository';
import { serialized } from './storage';

/** Read one consistent plan between edits. storedBridges can migrate old pairings
 * within this transaction. Calling the queued getPlanBridges here would deadlock. */
export function readPlanInputs() {
  return serialized(() => Promise.all([getSleepSchedule(), getLightRamp(), getTargets(), storedBridges()]));
}
