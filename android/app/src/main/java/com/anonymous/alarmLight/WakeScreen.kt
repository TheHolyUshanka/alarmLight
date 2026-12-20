package com.anonymous.alarmLight

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat

/**
 * The morning screen is a notification with a full-screen intent.
 * Android only opens that screen over the lock when the phone is already locked,
 * so the test posts the notification a few seconds later.
 */
object WakeScreen {
    const val ACTION_PREVIEW = "com.anonymous.alarmLight.WAKE_PREVIEW"
    const val CHANNEL_ID = "wake_alarm"
    const val NOTIFICATION_ID = 4102
    const val PREVIEW_DELAY_MS = 10_000L

    private const val PREVIEW_REQUEST = 4103
    private const val ACTIVITY_REQUEST = 4104

    fun schedulePreview(context: Context) {
        val alarmManager = context.getSystemService(AlarmManager::class.java)
        val triggerAt = System.currentTimeMillis() + PREVIEW_DELAY_MS
        alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, previewPending(context))
    }

    fun show(context: Context) {
        createChannel(context)
        val open = activityPending(context)
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(context.getString(R.string.wake_notification_title))
            .setContentText(context.getString(R.string.wake_notification_text))
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setFullScreenIntent(open, true)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.notify(NOTIFICATION_ID, notification)
    }

    fun cancel(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.cancel(NOTIFICATION_ID)
    }

    private fun createChannel(context: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val manager = context.getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(CHANNEL_ID, "Alarm", NotificationManager.IMPORTANCE_HIGH)
        channel.setSound(null, null)
        channel.enableVibration(false)
        channel.lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
        manager.createNotificationChannel(channel)
    }

    private fun previewPending(context: Context): PendingIntent {
        val intent = Intent(context, WakePreviewReceiver::class.java).setAction(ACTION_PREVIEW)
        return PendingIntent.getBroadcast(
            context,
            PREVIEW_REQUEST,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private fun activityPending(context: Context): PendingIntent {
        val intent = Intent(context, AlarmActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            context,
            ACTIVITY_REQUEST,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
