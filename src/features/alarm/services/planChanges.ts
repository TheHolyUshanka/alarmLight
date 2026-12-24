import * as alarms from '@storage/alarmRepository';
import * as lights from '@storage/lightRepository';
import * as bridges from '@storage/bridgeRepository';
import { requestPlanSync } from './syncNativePlan';

/**
 * Every edit that affects a scheduled alarm passes through here. Finish the storage
 * transaction before asking Android to reread it, so the two queues never wait on
 * each other. A failed sync has its own retry banner and doesn't undo a saved edit.
 */
function afterSave<Args extends unknown[], Result>(save: (...args: Args) => Promise<Result>) {
  return async (...args: Args) => {
    const result = await save(...args);
    requestPlanSync();
    return result;
  };
}
export const setSleepSchedule = afterSave(alarms.setSleepSchedule);
export const patchLightRamp = afterSave(alarms.patchLightRamp);
export const upsertTarget = afterSave(lights.upsertTarget);
export const removeTarget = afterSave(lights.removeTarget);
export const updateAddresses = afterSave(lights.updateAddresses);
export const upsertHueBridge = afterSave(bridges.upsertHueBridge);
