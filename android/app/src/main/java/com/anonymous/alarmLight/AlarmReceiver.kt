package com.anonymous.alarmLight

import android.app.AlarmManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Explicit alarms from this app. Not exported, so other apps cannot trigger a fade. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action == NoiseService.STOP) {
            NoiseService.stop(context)
            return
        }
        if (intent?.action == NapAlarm.ACTION) {
            val pending = goAsync()
            NapAlarm.finish(context, true, intent.getLongExtra("id", 0)) { pending?.finish() }
            return
        }
        if (intent?.action == WakeScreen.ACTION_DISMISS) {
            WakeScreen.cancel(context)
            return
        }
        if (intent?.action == RampScheduler.ACTION_WAKE) {
            if (intent.hasExtra(WakeScreen.EXTRA_TEST_VOLUME)) {
                WakeScreen.show(context, intent.getIntExtra(WakeScreen.EXTRA_TEST_VOLUME, 0))
                return
            }
            val plan = RampStore.readPlan(context) ?: return
            try {
                if (plan.enabled && intent.getIntExtra(RampScheduler.EXTRA_WAKE_MINUTE, -1) == plan.wakeUp) {
                    if (NapAlarm.active(context)) {
                        val pending = goAsync()
                        NapAlarm.finish(context, false) { pending?.finish() }
                    }
                    WakeScreen.show(context)
                }
            } finally {
                RampScheduler.scheduleWake(context)
            }
            return
        }
        if (intent?.action != RampScheduler.ACTION_EVALUATE) return
        val pending = goAsync()
        RampScheduler.apply(context) { pending.finish() }
    }
}

/** Boot and clock changes rebuild the wall-clock alarms from the saved minutes of the day. */
class ScheduleEventReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (
            action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED &&
            action != AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED &&
            action != Intent.ACTION_TIME_CHANGED &&
            action != Intent.ACTION_TIMEZONE_CHANGED
        ) {
            return
        }
        RampScheduler.scheduleWake(context)
        NapAlarm.restore(context)
        val pending = goAsync()
        RampScheduler.apply(context) { pending.finish() }
    }
}
