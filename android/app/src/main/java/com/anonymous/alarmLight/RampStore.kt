package com.anonymous.alarmLight

import android.content.Context

object RampStore {
    private const val PREFS = "light_ramp"
    private const val PLAN = "plan"
    private const val ACTIVE = "activePhase"
    private const val ACTIVE_END = "activeEnd"
    private const val HANDS_OFF = "handsOffUntil"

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

    /** While this is in the future, a running fade stays quiet and later alarms stay registered. */
    fun handsOffUntil(context: Context): Long = prefs(context).getLong(HANDS_OFF, 0L)

    fun setHandsOffUntil(context: Context, untilMillis: Long) {
        prefs(context).edit().putLong(HANDS_OFF, untilMillis).apply()
    }

    fun clearHandsOff(context: Context) {
        prefs(context).edit().remove(HANDS_OFF).apply()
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
