package com.anonymous.alarmLight

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/**
 * The morning screen is a notification with a full-screen intent.
 * Android only opens that screen over the lock when the phone is already locked,
 * so the test posts the notification a few seconds later.
 */
object WakeScreen {
    const val EXTRA_TEST_VOLUME = "testVolume"
    const val ACTION_DISMISS = "com.anonymous.alarmLight.DISMISS"
    const val CHANNEL_ID = "wake_alarm"
    const val NOTIFICATION_ID = 4102
    private const val ACTIVITY_REQUEST = 4104

    fun readiness(context: Context, volume: Int): String {
        val alarms = context.getSystemService(AlarmManager::class.java)
        if (Build.VERSION.SDK_INT >= 31 && !alarms.canScheduleExactAlarms()) return "exact"
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return "notifications"
        createChannel(context)
        val notifications = context.getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26 &&
            notifications.getNotificationChannel(CHANNEL_ID).importance < NotificationManager.IMPORTANCE_HIGH
        ) return "channel"
        if (Build.VERSION.SDK_INT >= 34 && !notifications.canUseFullScreenIntent()) return "fullscreen"
        if (volume == 0) return "muted"
        val audio = context.getSystemService(AudioManager::class.java)
        if (audio.getStreamVolume(AudioManager.STREAM_ALARM) == 0) return "system_muted"
        return "ready"
    }

    fun show(context: Context, testVolume: Int? = null, nap: Boolean = false) {
        val intent = Intent(context, WakeAlarmService::class.java)
        if (nap) intent.action = NapAlarm.ACTION
        if (testVolume != null) intent.putExtra(EXTRA_TEST_VOLUME, testVolume)
        ContextCompat.startForegroundService(context, intent)
    }

    fun notification(context: Context): Notification {
        createChannel(context)
        val open = activityPending(context)
        val dismiss = PendingIntent.getBroadcast(
            context, 4105, Intent(context, AlarmReceiver::class.java).setAction(ACTION_DISMISS),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        return NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(context.getString(R.string.wake_notification_title))
            .setContentText(context.getString(R.string.wake_notification_text))
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setFullScreenIntent(open, true)
            .setContentIntent(open)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setOngoing(true)
            .setDeleteIntent(dismiss)
            .addAction(0, context.getString(R.string.wake_stop), dismiss)
            .build()
    }

    fun cancel(context: Context) {
        context.stopService(Intent(context, WakeAlarmService::class.java))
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
