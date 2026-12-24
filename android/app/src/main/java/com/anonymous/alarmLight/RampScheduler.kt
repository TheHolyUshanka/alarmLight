package com.anonymous.alarmLight

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/** The wake alarm and the light fades share a plan but have separate pending intents. */
object RampScheduler {
    const val ACTION_EVALUATE = "com.anonymous.alarmLight.EVALUATE"
    const val ACTION_WAKE = "com.anonymous.alarmLight.WAKE"
    const val EXTRA_WAKE_MINUTE = "wakeMinute"
    private const val REQUEST_WAKE = 15
    private const val REQUEST_TEST = 16
    private const val TAG = "LightRamp"
    private const val REQUEST_DIM_START = 11
    private const val REQUEST_BRIGHTEN_START = 12
    private const val REQUEST_DIM_CHECKPOINT = 13
    private const val REQUEST_BRIGHTEN_CHECKPOINT = 14

    private val generation = AtomicInteger()
    private val executor = Executors.newSingleThreadExecutor()

    fun saveAndApply(context: Context, json: String): Boolean {
        val plan = RampPlan.parse(json)
        if (plan == null) {
            Log.e(TAG, "Ignored an unreadable light plan")
            return false
        }
        val previous = RampStore.readPlan(context)
        if (previous != null && !NapAlarm.active(context) && RampStore.activePhase(context).isNotEmpty() &&
            (!plan.enabled || !plan.lightsEnabled || previous.targets != plan.targets)) {
            RampLights.enqueue { RampLights.stopHueFade(previous) }
        }
        RampStore.savePlan(context, json)
        val scheduled = scheduleWake(context, plan)
        enqueue(context, fromEdit = true)
        return scheduled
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

    /** A light checkpoint at the wake minute must never cancel the sound alarm. */
    fun scheduleWake(context: Context, plan: RampPlan? = RampStore.readPlan(context)): Boolean {
        if (plan == null || !plan.enabled) {
            context.getSystemService(AlarmManager::class.java)?.cancel(pending(context, REQUEST_WAKE))
            if (!WakeAlarmService.testing && !WakeAlarmService.napping) WakeScreen.cancel(context)
            return true
        }
        val at = RampMath.nextWakeUp(System.currentTimeMillis(), plan.wakeUp)
        val wake = Intent(context, AlarmReceiver::class.java).setAction(ACTION_WAKE)
            .putExtra(EXTRA_WAKE_MINUTE, plan.wakeUp)
        return schedule(context, REQUEST_WAKE, at, wake)
    }

    /** Same delivery path as tomorrow's alarm, with a different PendingIntent identity. */
    fun scheduleTest(context: Context, volume: Int): Boolean {
        val wake = Intent(context, AlarmReceiver::class.java).setAction(ACTION_WAKE)
            .putExtra(WakeScreen.EXTRA_TEST_VOLUME, volume)
        return schedule(context, REQUEST_TEST, System.currentTimeMillis() + 10_000L, wake)
    }

    fun cancelTest(context: Context) {
        val wake = Intent(context, AlarmReceiver::class.java).setAction(ACTION_WAKE)
        context.getSystemService(AlarmManager::class.java)?.cancel(pending(context, REQUEST_TEST, wake))
        if (WakeAlarmService.testing) WakeScreen.cancel(context)
    }

    private fun doApply(context: Context, fromEdit: Boolean) {
        // In-flight fade ticks notice this and leave the new plan alone.
        RampStore.bumpEpoch()
        cancelFades(context)

        val plan = RampStore.readPlan(context)
        val now = System.currentTimeMillis()
        val active = RampStore.activePhase(context)
        val activeEnd = RampStore.activeEnd(context)

        if (NapAlarm.active(context)) {
            RampStore.clearActive(context)
            NapAlarm.scheduleLights(context)
            return
        }
        if (plan == null || !plan.enabled || !plan.lightsEnabled || plan.targets.isEmpty()) {
            RampStore.clearActive(context)
            RampService.stop(context)
            Log.i(TAG, "Light schedule is off")
            return
        }

        val dim = RampMath.describe(plan, RampMath.PHASE_DIM, now)
        val brighten = RampMath.describe(plan, RampMath.PHASE_BRIGHTEN, now)
        val inside = when {
            dim.inside -> RampMath.PHASE_DIM
            brighten.inside -> RampMath.PHASE_BRIGHTEN
            else -> null
        }
        val finishActive = (active == RampMath.PHASE_DIM || active == RampMath.PHASE_BRIGHTEN) &&
            inside != active &&
            RampMath.shouldFinish(plan, active, activeEnd, now, fromEdit)

        if (dim.durationMinutes > 0 && dim.nextStartMillis != Long.MAX_VALUE && !dim.inside) {
            schedule(context, REQUEST_DIM_START, dim.nextStartMillis)
        }
        if (brighten.durationMinutes > 0 && brighten.nextStartMillis != Long.MAX_VALUE && !brighten.inside) {
            schedule(context, REQUEST_BRIGHTEN_START, brighten.nextStartMillis)
        }

        // Queue the final level before the service's next tick, so it is not overwritten by a new fade.
        if (finishActive) {
            val endLevel = RampMath.endBrightness(plan, active)
            RampLights.enqueue {
                if (!NapAlarm.active(context) && RampStore.readPlan(context) == plan) RampLights.send(plan, endLevel, 1)
            }
        }

        if (inside == null) {
            RampStore.clearActive(context)
            RampService.stop(context)
        } else {
            val window = if (inside == RampMath.PHASE_DIM) dim else brighten
            RampStore.setActive(context, inside, window.endMillis)
            val checkpointAt = minOf(now + RampMath.CHECKPOINT_MS, window.endMillis)
            if (checkpointAt > now) {
                val request = if (inside == RampMath.PHASE_DIM) REQUEST_DIM_CHECKPOINT else REQUEST_BRIGHTEN_CHECKPOINT
                schedule(context, request, checkpointAt)
            }
            try {
                RampService.start(context, inside)
            } catch (error: Exception) {
                // The checkpoint above retries. Until then, put the lights at the current level.
                Log.e(TAG, "Could not start the fade service", error)
                val level = RampMath.blend(plan, inside, window, now)
                RampLights.enqueue {
                    if (!NapAlarm.active(context) && RampStore.readPlan(context) == plan) RampLights.send(plan, level, 30)
                }
            }
        }

        Log.i(TAG, "Updated light alarms (edit=$fromEdit, phase=$inside)")
    }

    internal fun schedule(context: Context, requestCode: Int, at: Long, wake: Intent? = null): Boolean {
        if (at <= System.currentTimeMillis()) return false
        val alarmManager = context.getSystemService(AlarmManager::class.java) ?: return false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
            Log.w(TAG, "Exact alarms are turned off")
            return false
        }
        val operation = pending(context, requestCode, wake)
        if (wake != null) {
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
        return true
    }

    private fun cancelFades(context: Context) {
        val alarmManager = context.getSystemService(AlarmManager::class.java) ?: return
        listOf(REQUEST_DIM_START, REQUEST_BRIGHTEN_START, REQUEST_DIM_CHECKPOINT, REQUEST_BRIGHTEN_CHECKPOINT)
            .forEach { requestCode -> alarmManager.cancel(pending(context, requestCode)) }
    }

    internal fun pending(context: Context, requestCode: Int, wake: Intent? = null): PendingIntent {
        val intent = wake ?: Intent(context, AlarmReceiver::class.java).apply {
            action = if (requestCode == REQUEST_WAKE) ACTION_WAKE else ACTION_EVALUATE
        }
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
