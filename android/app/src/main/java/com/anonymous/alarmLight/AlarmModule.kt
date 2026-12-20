package com.anonymous.alarmLight

import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class AlarmModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "AlarmModule"

    @ReactMethod
    fun applyPlan(planJson: String, promise: Promise) {
        try {
            RampScheduler.saveAndApply(reactContext, planJson)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("ALARM_ERROR", error)
        }
    }

    @ReactMethod
    fun canScheduleExactAlarms(promise: Promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            promise.resolve(true)
            return
        }
        val alarmManager = reactContext.getSystemService(AlarmManager::class.java)
        promise.resolve(alarmManager?.canScheduleExactAlarms() == true)
    }

    /** The Light button stopped a fade by hand. Later alarms, including the morning one, stay set. */
    @ReactMethod
    fun holdAutomationUntil(untilMillis: Double, promise: Promise) {
        try {
            val until = untilMillis.toLong()
            if (until > System.currentTimeMillis()) {
                RampStore.setHandsOffUntil(reactContext, until)
            }
            RampScheduler.apply(reactContext) {
                reactContext.runOnUiQueueThread { promise.resolve(true) }
            }
        } catch (error: Exception) {
            promise.reject("ALARM_ERROR", error)
        }
    }

    @ReactMethod
    fun openExactAlarmSettings() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
        val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(intent)
    }

    /**
     * Temporary. Pass false to only check permission. Pass true to post the wake screen
     * about 10 seconds later, so the phone can be locked first.
     * Resolves "ready", "scheduled", "needs_permission", or "needs_exact_alarm".
     */
    @ReactMethod
    fun previewWakeScreen(schedule: Boolean, promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                val notifications = reactContext.getSystemService(NotificationManager::class.java)
                if (notifications?.canUseFullScreenIntent() != true) {
                    promise.resolve("needs_permission")
                    return
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val alarmManager = reactContext.getSystemService(AlarmManager::class.java)
                if (alarmManager?.canScheduleExactAlarms() != true) {
                    promise.resolve("needs_exact_alarm")
                    return
                }
            }
            if (!schedule) {
                promise.resolve("ready")
                return
            }
            WakeScreen.schedulePreview(reactContext)
            promise.resolve("scheduled")
        } catch (error: SecurityException) {
            promise.resolve("needs_exact_alarm")
        } catch (error: Exception) {
            promise.reject("ALARM_ERROR", error)
        }
    }

    @ReactMethod
    fun openFullScreenIntentSettings() {
        if (Build.VERSION.SDK_INT < 34) return
        val intent = Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(intent)
    }
}
