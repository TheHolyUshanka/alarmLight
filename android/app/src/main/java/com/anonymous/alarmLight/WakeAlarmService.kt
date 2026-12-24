package com.anonymous.alarmLight

import android.app.Service
import android.content.Intent
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.lifecycle.MutableLiveData

/** Rings even when Android shows a heads-up notification instead of opening AlarmActivity. */
class WakeAlarmService : Service() {
    private val sound = AlarmSound(vibrateOnFailure = true)
    private val handler = Handler(Looper.getMainLooper())

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val testVolume = intent?.getIntExtra(WakeScreen.EXTRA_TEST_VOLUME, -1) ?: -1
        // A test must never take over the alarm already waking the user.
        if (ringing && !testing && testVolume >= 0) return START_NOT_STICKY
        testing = testVolume >= 0
        napping = intent?.action == NapAlarm.ACTION
        active.value = true
        startForeground(WakeScreen.NOTIFICATION_ID, WakeScreen.notification(this))
        if (!testing) NoiseService.stop(this)
        val plan = RampStore.readPlan(this)
        val volume = if (testing) testVolume else plan?.alarmVolume ?: BuildConfig.DEFAULT_ALARM_VOLUME
        if (volume > 0) sound.play(this, volume, plan?.alarmTone ?: AlarmTones.VIOLET) else sound.stop()
        handler.removeCallbacksAndMessages(null)
        handler.postDelayed({ stopSelf() }, AUTO_STOP_MS)
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        active.value = false
        testing = false
        napping = false
        handler.removeCallbacksAndMessages(null)
        sound.stop()
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val AUTO_STOP_MS = 10 * 60_000L
        private val active = MutableLiveData(false)
        val ringing get() = active.value == true
        @Volatile var napping = false
            private set
        @Volatile var testing = false
            private set

        fun closeWhenStopped(activity: AlarmActivity) {
            active.observe(activity) { if (!it) activity.finish() }
        }
    }
}
