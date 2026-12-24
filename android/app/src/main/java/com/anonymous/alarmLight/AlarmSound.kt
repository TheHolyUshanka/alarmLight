package com.anonymous.alarmLight

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log

/** Each preview and alarm owns its player and timeout. All callbacks run on main. */
class AlarmSound(private val vibrateOnFailure: Boolean = false) {
    private val handler = Handler(Looper.getMainLooper())
    private var player: MediaPlayer? = null
    private var vibrator: Vibrator? = null
    private var prepared = false
    private var selected: String? = null
    private var gain = 0f

    fun play(context: Context, percent: Int, tone: String = AlarmTones.VIOLET) {
        if (percent <= 0) return stop()
        gain = percent.coerceAtMost(100) / 100f
        if (selected == tone && player != null) {
            if (prepared) player?.setVolume(gain, gain)
            return
        }
        stop()
        selected = tone
        attempt(context, listOf(tone, AlarmTones.DEFAULT, AlarmTones.VIOLET).distinct())
    }

    private fun attempt(context: Context, tones: List<String>) {
        if (tones.isEmpty()) {
            if (vibrateOnFailure) {
                vibrator = context.getSystemService(Vibrator::class.java)
                val pattern = longArrayOf(0, 600, 600)
                if (android.os.Build.VERSION.SDK_INT >= 26) vibrator?.vibrate(VibrationEffect.createWaveform(pattern, 0))
                else vibrator?.vibrate(pattern, 0)
            }
            return
        }
        fun retry() {
            release()
            Log.w("AlarmSound", "Alarm audio unavailable, trying fallback")
            attempt(context, tones.drop(1))
        }
        try {
            val audio = MediaPlayer()
            player = audio
            audio.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
            audio.setWakeMode(context, PowerManager.PARTIAL_WAKE_LOCK)
            if (tones.first() == AlarmTones.VIOLET) {
                context.assets.openFd("violet_city.mp3").use {
                    audio.setDataSource(it.fileDescriptor, it.startOffset, it.length)
                }
            } else audio.setDataSource(context, AlarmTones.uri(tones.first()))
            audio.setOnErrorListener { failed, _, _ ->
                if (player === failed) retry()
                true
            }
            audio.setOnPreparedListener { ready ->
                if (player !== ready) return@setOnPreparedListener
                handler.removeCallbacksAndMessages(null)
                try {
                    ready.isLooping = true
                    ready.setVolume(gain, gain)
                    ready.start()
                    prepared = true
                } catch (_: Exception) { retry() }
            }
            handler.postDelayed({ if (player === audio && !prepared) retry() }, 4000)
            audio.prepareAsync()
        } catch (_: Exception) { retry() }
    }

    private fun release() {
        handler.removeCallbacksAndMessages(null)
        val old = player
        player = null
        prepared = false
        old?.release()
    }

    fun stop() {
        release()
        selected = null
        vibrator?.cancel()
        vibrator = null
    }
}
