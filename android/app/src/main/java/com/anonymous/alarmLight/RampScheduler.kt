package com.anonymous.alarmLight

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/**
 * The only place alarms are registered. Intents carry no brightness and no clock time:
 * each one reads the latest saved plan and decides again.
 */
object RampScheduler {
    const val ACTION_EVALUATE = "com.anonymous.alarmLight.EVALUATE"
    private const val TAG = "LightRamp"
    private const val REQUEST_DIM_START = 11
    private const val REQUEST_BRIGHTEN_START = 12
    private const val REQUEST_DIM_CHECKPOINT = 13
    private const val REQUEST_BRIGHTEN_CHECKPOINT = 14

    private val generation = AtomicInteger()
    private val executor = Executors.newSingleThreadExecutor()

    fun saveAndApply(context: Context, json: String) {
        if (RampPlan.parse(json) == null) {
            Log.e(TAG, "Ignored an unreadable light plan")
            return
        }
        RampStore.savePlan(context, json)
        enqueue(context, fromEdit = true)
    }

    fun apply(context: Context, onDone: (() -> Unit)? = null) {
        enqueue(context, fromEdit = false, onDone)
    }

    private fun enqueue(context: Context, fromEdit: Boolean, onDone: (() -> Unit)? = null) {
        val app = context.applicationContext
        val token = generation.incrementAndGet()
        executor.execute {
            try {
                if (token == generation.get()) doApply(app, fromEdit)
            } catch (error: Exception) {
                Log.e(TAG, "Could not update the light alarms", error)
            } finally {
                onDone?.invoke()
            }
        }
    }

    private fun doApply(context: Context, fromEdit: Boolean) {
        // In-flight fade ticks notice this and leave the new plan alone.
        RampStore.bumpEpoch()
        cancelAll(context)

        val plan = RampStore.readPlan(context)
        val now = System.currentTimeMillis()
        val active = RampStore.activePhase(context)
        val activeEnd = RampStore.activeEnd(context)

        if (plan == null || !plan.enabled || plan.targets.isEmpty()) {
            RampStore.clearActive(context)
            RampService.stop(context)
            Log.i(TAG, "Light schedule is off")
            return
        }

        var handsOffUntil = RampStore.handsOffUntil(context)
        if (handsOffUntil != 0L && now >= handsOffUntil) {
            RampStore.clearHandsOff(context)
            handsOffUntil = 0L
        }
        // A manual light switch quiets only the fade already in progress.
        val suppressed = handsOffUntil > now

        val dim = RampMath.describe(plan, RampMath.PHASE_DIM, now)
        val brighten = RampMath.describe(plan, RampMath.PHASE_BRIGHTEN, now)
        val inside = when {
            dim.inside -> RampMath.PHASE_DIM
            brighten.inside -> RampMath.PHASE_BRIGHTEN
            else -> null
        }
        val finishActive = !suppressed &&
            (active == RampMath.PHASE_DIM || active == RampMath.PHASE_BRIGHTEN) &&
            inside != active &&
            RampMath.shouldFinish(plan, active, activeEnd, now, fromEdit)

        // While a fade is suppressed, still register its next day so the morning alarm is not dropped.
        if (dim.durationMinutes > 0 && dim.nextStartMillis != Long.MAX_VALUE && (!dim.inside || suppressed)) {
            schedule(context, REQUEST_DIM_START, dim.nextStartMillis, alarmClock = false)
        }
        if (brighten.durationMinutes > 0 && brighten.nextStartMillis != Long.MAX_VALUE && (!brighten.inside || suppressed)) {
            schedule(context, REQUEST_BRIGHTEN_START, brighten.nextStartMillis, alarmClock = true)
        }

        // Queue the final level before the service's next tick, so it is not overwritten by a new fade.
        if (finishActive) {
            val endLevel = RampMath.endBrightness(plan, active)
            RampLights.enqueue { RampLights.send(plan, endLevel, 1) }
        }

        if (inside == null || suppressed) {
            RampStore.clearActive(context)
            RampService.stop(context)
        } else {
            val window = if (inside == RampMath.PHASE_DIM) dim else brighten
            RampStore.setActive(context, inside, window.endMillis)
            val checkpointAt = minOf(now + RampMath.CHECKPOINT_MS, window.endMillis)
            if (checkpointAt > now + 5_000) {
                val request = if (inside == RampMath.PHASE_DIM) REQUEST_DIM_CHECKPOINT else REQUEST_BRIGHTEN_CHECKPOINT
                schedule(context, request, checkpointAt, alarmClock = false)
            }
            try {
                RampService.start(context, inside)
            } catch (error: Exception) {
                // The checkpoint above retries. Until then, put the lights at the current level.
                Log.e(TAG, "Could not start the fade service", error)
                val level = RampMath.blend(plan, inside, window, now)
                RampLights.enqueue { RampLights.send(plan, level, 30) }
            }
        }

        Log.i(TAG, "Updated light alarms (edit=$fromEdit, phase=$inside)")
    }

    private fun schedule(context: Context, requestCode: Int, at: Long, alarmClock: Boolean) {
        if (at <= System.currentTimeMillis()) return
        val alarmManager = context.getSystemService(AlarmManager::class.java) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
            Log.w(TAG, "Exact alarms are turned off")
            return
        }
        val operation = pending(context, requestCode)
        if (alarmClock) {
            val show = PendingIntent.getActivity(
                context,
                0,
                Intent(context, MainActivity::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            alarmManager.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), operation)
        } else {
            alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, operation)
        }
    }

    private fun cancelAll(context: Context) {
        val alarmManager = context.getSystemService(AlarmManager::class.java) ?: return
        listOf(REQUEST_DIM_START, REQUEST_BRIGHTEN_START, REQUEST_DIM_CHECKPOINT, REQUEST_BRIGHTEN_CHECKPOINT)
            .forEach { requestCode -> alarmManager.cancel(pending(context, requestCode)) }
    }

    private fun pending(context: Context, requestCode: Int): PendingIntent {
        val intent = Intent(context, AlarmReceiver::class.java).apply { action = ACTION_EVALUATE }
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
