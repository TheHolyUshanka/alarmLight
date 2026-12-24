package com.anonymous.alarmLight

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * React Native entry points for the contract in src/native/types.ts. Keep promise results
 * compatible with the typed wrappers and marshal player operations to the main thread.
 */
class AlarmModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "AlarmModule"

    @ReactMethod
    fun napDeadline(promise: Promise) {
        if (NapAlarm.deadline(reactContext) > System.currentTimeMillis() + 1000L) {
            runCatching { NapAlarm.restore(reactContext) }
        }
        promise.resolve(NapAlarm.deadline(reactContext).toDouble())
    }

    @ReactMethod
    fun setNap(minutes: Double, promise: Promise) {
        try {
            if (minutes == 0.0) {
                NapAlarm.finish(reactContext, false, cancelled = true)
                promise.resolve(0.0)
            } else {
                promise.resolve(NapAlarm.start(reactContext, minutes.toInt()).toDouble())
            }
        } catch (error: Exception) {
            promise.reject("NAP_ERROR", error)
        }
    }

    @ReactMethod
    fun hueCredential(value: String, seal: Boolean, promise: Promise) {
        try {
            promise.resolve(if (seal) HueCredentials.seal(value) else HueCredentials.open(value))
        } catch (_: Exception) {
            promise.reject("HUE_KEY", "Could not access the Hue pairing. Please pair the bridge again.")
        }
    }

    private val noiseListener: (Boolean) -> Unit = { playing ->
        if (reactContext.hasActiveReactInstance()) reactContext.emitDeviceEvent("alarmLightNoise", playing)
    }

    @ReactMethod
    fun noisePlaying(promise: Promise) {
        NoiseService.onChange = noiseListener
        promise.resolve(NoiseService.running)
    }

    @ReactMethod
    fun setNoise(sound: String, volume: Double, deadline: Double, promise: Promise) {
        try {
            NoiseService.onChange = noiseListener
            if (deadline <= System.currentTimeMillis()) NoiseService.stop(reactContext)
            else NoiseService.play(reactContext, sound, volume.toInt(), deadline.toLong())
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("NOISE_ERROR", error)
        }
    }

    private val preview = AlarmSound()

    @ReactMethod
    fun alarmTones(promise: Promise) {
        try {
            promise.resolve(AlarmTones.list(reactContext))
        } catch (error: Exception) {
            promise.reject("TONES_ERROR", error)
        }
    }

    @ReactMethod
    fun previewTone(percent: Double, tone: String) {
        reactContext.runOnUiQueueThread {
            if (percent < 0) preview.stop() else preview.play(reactContext, percent.toInt(), tone)
        }
    }

    override fun invalidate() {
        reactContext.runOnUiQueueThread { preview.stop() }
        if (NoiseService.onChange === noiseListener) NoiseService.onChange = null
        super.invalidate()
    }

    @ReactMethod
    fun applyPlan(planJson: String, promise: Promise) {
        try {
            promise.resolve(RampScheduler.saveAndApply(reactContext, planJson))
        } catch (error: Exception) {
            promise.reject("ALARM_ERROR", error)
        }
    }

    /** Always recheck at scheduling time, including after a trip to system settings. */
    @ReactMethod
    fun checkWakeAlarm(volume: Double, scheduleTest: Boolean, promise: Promise) {
        try {
            val percent = volume.toInt().coerceIn(0, 100)
            val status = WakeScreen.readiness(reactContext, percent)
            if (!scheduleTest || status != "ready") {
                promise.resolve(status)
                return
            }
            promise.resolve(if (RampScheduler.scheduleTest(reactContext, percent)) "scheduled" else "exact")
        } catch (error: Exception) {
            promise.reject("WAKE_ALARM_ERROR", error)
        }
    }

    @ReactMethod
    fun cancelWakeTest() {
        RampScheduler.cancelTest(reactContext)
    }

    @ReactMethod
    fun openWakeSettings(issue: String, promise: Promise) {
        val pkg = reactContext.packageName
        val uri = Uri.parse("package:$pkg")
        val settings = when (issue) {
            "exact" -> Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, uri)
            "fullscreen" -> Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, uri)
            "channel" -> Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
                .putExtra(Settings.EXTRA_CHANNEL_ID, WakeScreen.CHANNEL_ID)
            "notifications" -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
            "system_muted" -> Intent(Settings.ACTION_SOUND_SETTINGS)
            else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, uri)
        }
        try {
            reactContext.startActivity(settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("WAKE_SETTINGS_ERROR", error)
        }
    }
}
