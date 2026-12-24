package com.anonymous.alarmLight

import android.os.Build
import android.os.Bundle
import android.text.format.DateFormat
import android.view.WindowManager
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import java.util.Date

/** The swipe screen shown above the keyguard while the alarm service is ringing. */
class AlarmActivity : AppCompatActivity() {
    private lateinit var timeView: TextView
    private lateinit var dateView: TextView

    private val clock = object : Runnable {
        override fun run() {
            showClock()
            timeView.postDelayed(this, CLOCK_TICK_MS)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
            )
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContentView(R.layout.activity_alarm)
        WakeAlarmService.closeWhenStopped(this)

        timeView = findViewById(R.id.alarm_time)
        dateView = findViewById(R.id.alarm_date)
        findViewById<AlarmSwipeView>(R.id.alarm_swipe).onDismiss = { close() }

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    // A back gesture must not silently dismiss a ringing alarm.
                    moveTaskToBack(true)
                }
            },
        )
    }

    override fun onStart() {
        super.onStart()
        timeView.removeCallbacks(clock)
        timeView.post(clock)
    }

    override fun onStop() {
        timeView.removeCallbacks(clock)
        super.onStop()
    }

    private fun showClock() {
        val now = Date()
        timeView.text = DateFormat.getTimeFormat(this).format(now)
        dateView.text = DateFormat.format("EEEE, d MMMM", now)
    }

    private fun close() {
        WakeScreen.cancel(this)
        finish()
    }

    companion object {
        private const val CLOCK_TICK_MS = 15_000L
    }
}
