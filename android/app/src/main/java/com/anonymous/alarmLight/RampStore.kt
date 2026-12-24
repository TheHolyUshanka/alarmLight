package com.anonymous.alarmLight

import android.content.Context

/**
 * Native snapshot used before React starts. The persisted active window survives service restarts.
 * The process-local epoch invalidates callbacks from replaced windows.
 */
object RampStore {
    private const val PREFS = "light_ramp"
    private const val PLAN = "plan"
    private const val ACTIVE = "activePhase"
    private const val ACTIVE_END = "activeEnd"

    private val lock = Any()
    private var epoch = 0

    fun bumpEpoch(): Int = synchronized(lock) {
        epoch += 1
        epoch
    }

    fun epoch(): Int = synchronized(lock) { epoch }

    fun savePlan(context: Context, json: String) {
        prefs(context).edit().putString(PLAN, json).apply()
    }

    fun planJson(context: Context) = prefs(context).getString(PLAN, null)

    fun readPlan(context: Context): RampPlan? {
        val raw = prefs(context).getString(PLAN, null) ?: return null
        return RampPlan.parse(raw)
    }

    fun activePhase(context: Context): String = prefs(context).getString(ACTIVE, "") ?: ""

    fun activeEnd(context: Context): Long = prefs(context).getLong(ACTIVE_END, 0L)

    fun setActive(context: Context, phase: String, endMillis: Long) {
        prefs(context).edit().putString(ACTIVE, phase).putLong(ACTIVE_END, endMillis).apply()
    }

    fun clearActive(context: Context) {
        prefs(context).edit().remove(ACTIVE).remove(ACTIVE_END).apply()
    }

    /** Drops the running fade only when no newer schedule update has taken over. */
    fun clearActiveIfCurrent(context: Context, seenEpoch: Int): Boolean = synchronized(lock) {
        if (epoch != seenEpoch) return false
        clearActive(context)
        true
    }

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
