package com.anonymous.alarmLight

import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.provider.Settings
import org.json.JSONObject
import kotlin.math.roundToInt

/** A one-shot alarm independent of the enabled flag and the daily wake intent. */
object NapAlarm {
    const val ACTION = "com.anonymous.alarmLight.NAP"
    private const val REQUEST = 17
    private const val FADE_REQUEST = 18
    const val PHASE = "nap"
    const val FADE_MS = 300_000L
    const val CANCEL_MS = 10_000L
    fun fadeDuration(minutes: Int) = minOf(FADE_MS, minutes * 60_000L / 4)
    private fun prefs(context: Context) = context.getSharedPreferences("nap", Context.MODE_PRIVATE)
    private fun boot(context: Context) = Settings.Global.getInt(context.contentResolver, "boot_count", -1)
    private fun intent(context: Context, id: Long) =
        Intent(context, AlarmReceiver::class.java).setAction(ACTION).putExtra("id", id)

    fun active(context: Context) = prefs(context).contains("id")

    fun deadline(context: Context): Long {
        if (prefs(context).getBoolean("restoring", false)) return 0L
        return endTime(context)
    }

    private fun endTime(context: Context): Long {
        val state = prefs(context)
        if (!state.contains("id")) return 0L
        // Clock edits should not lengthen a nap. Only use wall time across a reboot.
        return if (state.getInt("boot", -2) == boot(context))
            System.currentTimeMillis() + (state.getLong("elapsed", 0) - SystemClock.elapsedRealtime())
        else state.getLong("end", 0)
    }

    @Synchronized fun start(context: Context, minutes: Int): Long {
        require(minutes in BuildConfig.MIN_NAP_MINUTES..BuildConfig.MAX_NAP_MINUTES)
        if (deadline(context) > System.currentTimeMillis()) return deadline(context)
        if (active(context)) finish(context, false)
        val raw = requireNotNull(RampStore.planJson(context))
        val plan = requireNotNull(RampPlan.parse(raw))
        val duration = minutes * 60_000L
        val end = System.currentTimeMillis() + duration
        check(RampScheduler.schedule(context, REQUEST, end, intent(context, end)))
        prefs(context).edit().putLong("id", end).putLong("end", end)
            .putLong("elapsed", SystemClock.elapsedRealtime() + duration)
            .putLong("fade", fadeDuration(minutes))
            .putInt("boot", boot(context)).putString("plan", raw).apply()
        RampStore.bumpEpoch()
        RampLights.enqueue {
            val levels = RampLights.snapshot(plan)
            synchronized(this) {
                if (prefs(context).getLong("id", 0) != end) return@enqueue
                prefs(context).edit().putString("levels", levels.toString()).apply()
            }
            if (!prefs(context).getBoolean("restoring", false)) RampLights.power(plan, false)
        }
        RampScheduler.apply(context)
        return end
    }

    fun interpolate(from: Int, to: Int, progress: Double) =
        (from + (to - from) * progress.coerceIn(0.0, 1.0)).roundToInt()

    @Synchronized fun scheduleLights(context: Context) {
        val state = prefs(context)
        val plan = state.getString("plan", null)?.let { RampPlan.parse(it) }
        val start = endTime(context) - state.getLong("fade", FADE_MS)
        if (plan == null || plan.targets.isEmpty()) {
            RampService.stop(context)
        } else if (start > System.currentTimeMillis() + 500 &&
            RampScheduler.schedule(context, FADE_REQUEST, start)) {
            RampService.stop(context)
        } else {
            RampStore.setActive(context, PHASE, endTime(context) + state.getLong("fade", FADE_MS))
            RampService.start(context, PHASE)
        }
    }

    /** Called on the same queue as regular fade writes, even when JS is asleep. */
    fun tick(context: Context): Boolean {
        val state = prefs(context)
        val id = state.getLong("id", 0)
        val plan = state.getString("plan", null)?.let { RampPlan.parse(it) } ?: return false
        val elapsed = System.currentTimeMillis() - endTime(context)
        if (state.getBoolean("restoring", false)) {
            val levels = JSONObject(state.getString("levels", "{}") ?: "{}")
            val duration = state.getLong("fade", FADE_MS)
            val start = state.getInt("restoreFrom", plan.brightenEndBrightness)
            val transition = if (duration == CANCEL_MS) 1 else 5
            val seconds = if (elapsed >= duration) 0 else transition
            RampLights.restoreLevels(plan, levels, elapsed.toDouble() / duration, seconds, start,
                (elapsed + seconds * 1000L).toDouble() / duration)
            if (elapsed >= duration) {
                synchronized(this) {
                    if (state.getLong("id", 0) == id) state.edit().clear().apply()
                }
                return false
            }
        } else {
            val duration = state.getLong("fade", FADE_MS)
            val progress = 1.0 + elapsed.toDouble() / duration
            val level = interpolate(plan.brightenStartBrightness, plan.brightenEndBrightness, progress)
            if (progress < 0.02) RampLights.send(plan, plan.brightenStartBrightness, 0)
            val hueLevel = interpolate(plan.brightenStartBrightness, plan.brightenEndBrightness, progress + 5000.0 / duration)
            val hue = plan.targets.filter { it.kind != "elgato" }
            val elgato = plan.targets.filter { it.kind == "elgato" }
            RampLights.send(plan.copy(targets = hue), hueLevel, 5)
            RampLights.send(plan.copy(targets = elgato), level, 0)
        }
        return true
    }

    fun tickDelay(context: Context) = if (prefs(context).getLong("fade", 0) == CANCEL_MS) 500L else 5_000L

    @Synchronized fun restore(context: Context) {
        if (!active(context) || prefs(context).getBoolean("restoring", false)) return
        val end = deadline(context)
        val id = prefs(context).getLong("id", 0)
        if (end <= System.currentTimeMillis()) {
            finish(context, ring = false)
            return
        }
        prefs(context).edit().putLong("end", end).apply()
        RampScheduler.schedule(context, REQUEST, end, intent(context, id))
    }

    @Synchronized fun finish(context: Context, ring: Boolean, id: Long? = null, cancelled: Boolean = false, done: () -> Unit = {}) {
        val state = prefs(context)
        if (!active(context) || (id != null && id != state.getLong("id", 0)) ||
            (ring && state.getBoolean("restoring", false))) {
            done()
            return
        }
        val plan = state.getString("plan", null)?.let { RampPlan.parse(it) }
        val levels = JSONObject(state.getString("levels", "{}") ?: "{}")
        val restoring = (ring || cancelled) && plan != null && plan.targets.isNotEmpty()
        if (restoring && cancelled && plan != null) {
            val remaining = endTime(context) - System.currentTimeMillis()
            val fade = state.getLong("fade", FADE_MS)
            val from = if (remaining > fade) 1 else interpolate(
                plan.brightenStartBrightness, plan.brightenEndBrightness, 1.0 - remaining.toDouble() / fade
            )
            state.edit().putBoolean("restoring", true).putInt("restoreFrom", from)
                .putLong("fade", CANCEL_MS).putLong("end", System.currentTimeMillis())
                .putLong("elapsed", SystemClock.elapsedRealtime()).putInt("boot", boot(context)).apply()
        } else if (restoring) state.edit().putBoolean("restoring", true).apply()
        else state.edit().clear().apply()
        RampStore.bumpEpoch()
        context.getSystemService(AlarmManager::class.java).cancel(RampScheduler.pending(context, FADE_REQUEST))
        context.getSystemService(AlarmManager::class.java).cancel(
            RampScheduler.pending(context, REQUEST, intent(context, 0))
        )
        RampLights.enqueue {
            try {
                if (plan != null && restoring) RampLights.send(plan, state.getInt("restoreFrom", plan.brightenEndBrightness), 0)
                else if (plan != null && levels.length() > 0) RampLights.restoreLevels(plan, levels, 1.0, 0)
                else if (plan != null) RampLights.power(plan, true)
            } finally {
                done()
            }
        }
        if (ring) WakeScreen.show(context, nap = true)
        RampScheduler.apply(context)
    }
}
