package com.anonymous.alarmLight

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Explicit alarms from this app. Not exported, so other apps cannot trigger a fade. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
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
            action != Intent.ACTION_TIME_CHANGED &&
            action != Intent.ACTION_TIMEZONE_CHANGED
        ) {
            return
        }
        val pending = goAsync()
        RampScheduler.apply(context) { pending.finish() }
    }
}
