package com.anonymous.alarmLight

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.drawable.Drawable
import android.os.Build
import android.util.AttributeSet
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.animation.DecelerateInterpolator
import androidx.core.content.ContextCompat
import kotlin.math.abs

/**
 * A slide-to-stop bar. The fill is drawn in the same coordinates as the handle:
 * nothing at the start, up to the handle while dragging, and the whole bar at the end.
 */
class AlarmSwipeView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : View(context, attrs) {

    var onDismiss: (() -> Unit)? = null

    private val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.alarmTrack)
    }
    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.alarmSwipe)
    }
    private val thumbPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.alarmThumb)
    }
    private val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.alarmTextMuted)
        textAlign = Paint.Align.CENTER
        textSize = 16f * resources.displayMetrics.density
    }
    private val label = context.getString(R.string.wake_swipe)
    private val chevron: Drawable = requireNotNull(ContextCompat.getDrawable(context, R.drawable.ic_alarm_chevron))
    private val pill = RectF()

    private var progress = 0f
    private var dragging = false
    private var grabOffset = 0f
    private var animator: ValueAnimator? = null

    init {
        contentDescription = label
        isClickable = true
    }

    override fun onDraw(canvas: Canvas) {
        val widthPx = width.toFloat()
        val heightPx = height.toFloat()
        if (widthPx <= 0f || heightPx <= 0f) return

        val radius = heightPx / 2f
        pill.set(0f, 0f, widthPx, heightPx)
        canvas.drawRoundRect(pill, radius, radius, trackPaint)

        val thumbCenter = thumbCenter(widthPx, heightPx)
        if (progress > 0f) {
            val fillRight = fillRight(widthPx, heightPx)
            val save = canvas.save()
            canvas.clipRect(0f, 0f, fillRight, heightPx)
            canvas.drawRoundRect(pill, radius, radius, fillPaint)
            canvas.restoreToCount(save)
        }

        labelPaint.alpha = ((1f - progress).coerceIn(0f, 1f) * 255f).toInt()
        val textY = heightPx / 2f - (labelPaint.ascent() + labelPaint.descent()) / 2f
        canvas.drawText(label, widthPx / 2f, textY, labelPaint)

        canvas.drawCircle(thumbCenter, radius, radius, thumbPaint)
        val icon = (heightPx * 0.34f).toInt()
        val iconLeft = (thumbCenter - icon / 2f).toInt()
        val iconTop = ((heightPx - icon) / 2f).toInt()
        chevron.setBounds(iconLeft, iconTop, iconLeft + icon, iconTop + icon)
        chevron.draw(canvas)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        val widthPx = width.toFloat()
        val heightPx = height.toFloat()
        if (widthPx <= heightPx) return false

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                val center = thumbCenter(widthPx, heightPx)
                val slop = 12f * resources.displayMetrics.density
                if (abs(event.x - center) > heightPx / 2f + slop) return false
                animator?.cancel()
                dragging = true
                grabOffset = event.x - center
                parent?.requestDisallowInterceptTouchEvent(true)
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                if (!dragging) return false
                progress = progressForCenter(event.x - grabOffset, widthPx, heightPx)
                invalidate()
                return true
            }
            MotionEvent.ACTION_UP -> {
                if (!dragging) return false
                dragging = false
                progress = progressForCenter(event.x - grabOffset, widthPx, heightPx)
                if (progress >= DISMISS_THRESHOLD) {
                    settle(1f) { performClick() }
                } else {
                    settle(0f, null)
                }
                return true
            }
            MotionEvent.ACTION_CANCEL -> {
                if (!dragging) return false
                dragging = false
                settle(0f, null)
                return true
            }
        }
        return false
    }

    override fun performClick(): Boolean {
        super.performClick()
        onDismiss?.invoke()
        return true
    }

    /** Handle center sits in the end cap at rest, and in the far cap when [progress] is 1. */
    private fun thumbCenter(widthPx: Float, heightPx: Float): Float {
        val radius = heightPx / 2f
        return radius + progress * (widthPx - heightPx)
    }

    /**
     * Fill stops at the handle while it is moving, and reaches the far end of the bar
     * only when the handle is there. At rest this is inside the handle, and [onDraw] skips it.
     */
    private fun fillRight(widthPx: Float, heightPx: Float): Float {
        val radius = heightPx / 2f
        return radius + progress * (widthPx - radius)
    }

    private fun progressForCenter(center: Float, widthPx: Float, heightPx: Float): Float {
        val radius = heightPx / 2f
        val travel = widthPx - heightPx
        return ((center - radius) / travel).coerceIn(0f, 1f)
    }

    private fun settle(target: Float, end: (() -> Unit)?) {
        animator?.cancel()
        val from = progress
        if (target == 1f) {
            if (Build.VERSION.SDK_INT >= 30) {
                performHapticFeedback(HapticFeedbackConstants.CONFIRM)
            } else {
                performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK)
            }
        }
        animator = ValueAnimator.ofFloat(from, target).apply {
            duration = if (target == 1f) 90L else 240L
            interpolator = DecelerateInterpolator()
            addUpdateListener {
                progress = it.animatedValue as Float
                invalidate()
            }
            addListener(object : AnimatorListenerAdapter() {
                private var cancelled = false

                override fun onAnimationCancel(animation: Animator) {
                    cancelled = true
                }

                override fun onAnimationEnd(animation: Animator) {
                    if (cancelled) return
                    progress = target
                    invalidate()
                    end?.invoke()
                }
            })
            start()
        }
    }

    companion object {
        private const val DISMISS_THRESHOLD = 0.85f
    }
}
