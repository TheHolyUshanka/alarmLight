package com.anonymous.alarmLight

import java.util.Calendar
import kotlin.math.abs
import kotlin.math.roundToInt

/** Times of day use local minutes, while windows use epoch milliseconds. Calendar
 * advances by local dates across DST. Keep clamping aligned with the dial via the
 * cross-platform cases in tests/fixtures/schedules.json. */
data class PhaseWindow(
    val durationMinutes: Int,
    val inside: Boolean,
    val startMillis: Long,
    val endMillis: Long,
    val nextStartMillis: Long,
    val previousEndMillis: Long,
)

object RampMath {
    const val PHASE_DIM = "dim"
    const val PHASE_BRIGHTEN = "brighten"
    const val MINUTES_PER_DAY = 24 * 60
    const val TICK_MS = 30_000L
    const val CHECKPOINT_MS = 15 * 60 * 1000L
    const val FINISH_GRACE_MS = 15 * 60 * 1000L

    fun nextWakeUp(now: Long, minute: Int): Long {
        val day = Calendar.getInstance().apply { timeInMillis = now }
        val today = atMinute(day, minute).timeInMillis
        if (today > now) return today
        day.add(Calendar.DATE, 1)
        return atMinute(day, minute).timeInMillis
    }

    fun describe(plan: RampPlan, phase: String, now: Long): PhaseWindow {
        val (dimMinutes, brightenMinutes) = clampedDurations(plan)
        val duration = if (phase == PHASE_DIM) dimMinutes else brightenMinutes
        val endMinute = if (phase == PHASE_DIM) plan.bedtime else plan.wakeUp
        if (duration <= 0) {
            return PhaseWindow(0, false, 0L, 0L, Long.MAX_VALUE, 0L)
        }

        val today = Calendar.getInstance()
        var inside = false
        var insideStart = 0L
        var insideEnd = 0L
        var nextStart = Long.MAX_VALUE
        var previousEnd = 0L

        for (delta in -1..2) {
            val day = (today.clone() as Calendar).apply { add(Calendar.DATE, delta) }
            val end = atMinute(day, endMinute)
            val start = (end.clone() as Calendar).apply { add(Calendar.MINUTE, -duration) }
            val startMillis = start.timeInMillis
            val endMillis = end.timeInMillis
            if (now >= startMillis && now < endMillis) {
                inside = true
                insideStart = startMillis
                insideEnd = endMillis
            }
            if (startMillis > now && startMillis < nextStart) nextStart = startMillis
            if (endMillis <= now && endMillis > previousEnd) previousEnd = endMillis
        }

        return PhaseWindow(duration, inside, insideStart, insideEnd, nextStart, previousEnd)
    }

    /** The end instant of this phase nearest the fade that is already running. */
    fun closestEnd(anchorMillis: Long, minuteOfDay: Int): Long {
        val anchor = Calendar.getInstance().apply { timeInMillis = anchorMillis }
        var best = anchorMillis
        var bestDistance = Long.MAX_VALUE
        for (delta in -1..1) {
            val day = (anchor.clone() as Calendar).apply { add(Calendar.DATE, delta) }
            val candidate = atMinute(day, minuteOfDay).timeInMillis
            val distance = abs(candidate - anchorMillis)
            if (distance < bestDistance) {
                bestDistance = distance
                best = candidate
            }
        }
        return best
    }

    /**
     * A running fade writes its end brightness when the edited window has already finished.
     * A late checkpoint does that only within a few minutes, so opening the phone at noon
     * does not set the bedtime brightness.
     */
    fun shouldFinish(plan: RampPlan, phase: String, activeEnd: Long, now: Long, fromEdit: Boolean): Boolean {
        if (activeEnd <= 0L) return false
        val (dimMinutes, brightenMinutes) = clampedDurations(plan)
        val duration = if (phase == PHASE_DIM) dimMinutes else brightenMinutes
        val endMinute = if (phase == PHASE_DIM) plan.bedtime else plan.wakeUp
        if (duration <= 0) return fromEdit
        val newEnd = closestEnd(activeEnd, endMinute)
        val newStart = Calendar.getInstance().apply {
            timeInMillis = newEnd
            add(Calendar.MINUTE, -duration)
        }.timeInMillis
        if (now >= newStart && now < newEnd) return false
        return now >= newEnd && (fromEdit || now - newEnd <= FINISH_GRACE_MS)
    }

    fun blend(plan: RampPlan, phase: String, window: PhaseWindow, now: Long): Int {
        val from = if (phase == PHASE_DIM) plan.dimStartBrightness else plan.brightenStartBrightness
        val to = if (phase == PHASE_DIM) plan.dimEndBrightness else plan.brightenEndBrightness
        val span = (window.endMillis - window.startMillis).coerceAtLeast(1L)
        val progress = ((now - window.startMillis).toDouble() / span).coerceIn(0.0, 1.0)
        return (from + (to - from) * progress).roundToInt().coerceIn(BuildConfig.MIN_BRIGHTNESS, BuildConfig.MAX_BRIGHTNESS)
    }

    fun endBrightness(plan: RampPlan, phase: String): Int {
        return if (phase == PHASE_DIM) plan.dimEndBrightness else plan.brightenEndBrightness
    }

    private fun clampedDurations(plan: RampPlan): Pair<Int, Int> {
        val sleep = durationBetween(plan.bedtime, plan.wakeUp)
        val dim = minOf(plan.dimDuration.coerceAtLeast(0), MINUTES_PER_DAY - sleep)
        val brighten = minOf(plan.brightenDuration.coerceAtLeast(0), sleep)
        return dim to brighten
    }

    private fun durationBetween(from: Int, to: Int): Int = wrapMinutes(to - from)

    private fun atMinute(day: Calendar, minuteOfDay: Int): Calendar {
        return (day.clone() as Calendar).apply {
            set(Calendar.HOUR_OF_DAY, minuteOfDay / 60)
            set(Calendar.MINUTE, minuteOfDay % 60)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
    }

    fun wrapMinutes(minutes: Int) = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
}
