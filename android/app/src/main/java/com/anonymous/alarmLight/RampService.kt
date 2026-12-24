package com.anonymous.alarmLight

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/**
 * Runs one active fade. Hue bridges interpolate to the next checkpoint. Elgato needs periodic
 * writes. Each tick checks the plan epoch so late work cannot reschedule a superseded fade.
 */
class RampService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private var wakeLock: PowerManager.WakeLock? = null
    private var wifiLock: WifiManager.WifiLock? = null
    @Volatile private var lastLevel: Int? = null
    @Volatile private var hueScheduled = false
    private var phase: String = RampMath.PHASE_DIM

    @Volatile
    private var alive = false

    override fun onCreate() {
        super.onCreate()
        createChannel()
        val power = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "alarmLight:ramp")
        wakeLock?.setReferenceCounted(false)
        try {
            val wifi = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
            val mode = if (Build.VERSION.SDK_INT >= 29) {
                WifiManager.WIFI_MODE_FULL_LOW_LATENCY
            } else {
                @Suppress("DEPRECATION")
                WifiManager.WIFI_MODE_FULL_HIGH_PERF
            }
            wifiLock = wifi.createWifiLock(mode, "alarmLight:ramp")
            wifiLock?.setReferenceCounted(false)
        } catch (error: Exception) {
            Log.w(TAG, "Wifi lock is unavailable", error)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val stored = RampStore.activePhase(this)
        phase = intent?.getStringExtra(EXTRA_PHASE) ?: stored.ifEmpty { RampMath.PHASE_DIM }
        val title = when (phase) {
            NapAlarm.PHASE -> "Adjusting nap lights"
            RampMath.PHASE_BRIGHTEN -> "Brightening lights"
            else -> "Dimming lights"
        }
        try {
            val notification = notification(title)
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        } catch (error: Exception) {
            Log.e(TAG, "Could not keep the fade running", error)
            stopSelf()
            return START_NOT_STICKY
        }

        // Bound every acquisition even if a network operation fails.
        val remaining = (RampStore.activeEnd(this) - System.currentTimeMillis()).coerceIn(0L, 4 * 3600_000L)
        if (wakeLock?.isHeld == true) wakeLock?.release()
        wakeLock?.acquire(remaining + 60_000L)
        lastLevel = null
        hueScheduled = false
        alive = true
        handler.removeCallbacksAndMessages(null)
        handler.postDelayed({ stopSelf(startId) }, remaining + 60_000L)
        runTick(0L)
        return START_STICKY
    }

    override fun onDestroy() {
        alive = false
        handler.removeCallbacksAndMessages(null)
        if (wakeLock?.isHeld == true) wakeLock?.release()
        if (wifiLock?.isHeld == true) wifiLock?.release()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun runTick(delayMs: Long) {
        handler.postDelayed({
            if (!alive) return@postDelayed
            val phaseNow = phase
            val seen = RampStore.epoch()
            RampLights.enqueue {
                val outcome = try {
                    runCatching { wifiLock?.acquire() }
                    evaluate(phaseNow, seen)
                } catch (_: Exception) {
                    Log.w(TAG, "Fade update failed")
                    Tick.Stop
                } finally {
                    if (wifiLock?.isHeld == true) runCatching { wifiLock?.release() }
                }
                handler.post {
                    if (!alive || RampStore.epoch() != seen) return@post
                    when (outcome) {
                        Tick.Continue -> runTick(if (phaseNow == NapAlarm.PHASE) NapAlarm.tickDelay(this@RampService) else RampMath.TICK_MS)
                        Tick.Reschedule -> {
                            alive = false
                            stopSelf()
                            RampScheduler.apply(this@RampService)
                        }
                        Tick.Stop -> stopSelf()
                        Tick.Ignore -> Unit
                    }
                }
            }
        }, delayMs)
    }

    private fun evaluate(phaseNow: String, seen: Int): Tick {
        if (RampStore.epoch() != seen) return Tick.Ignore
        if (NapAlarm.active(this)) {
            if (phaseNow != NapAlarm.PHASE) return Tick.Ignore
            return if (NapAlarm.tick(this)) Tick.Continue else Tick.Reschedule
        }
        if (phaseNow == NapAlarm.PHASE) return Tick.Reschedule
        val plan = RampStore.readPlan(this) ?: return Tick.Reschedule
        if (!plan.enabled || !plan.lightsEnabled || plan.targets.isEmpty()) return Tick.Reschedule

        val now = System.currentTimeMillis()
        val window = RampMath.describe(plan, phaseNow, now)
        if (window.inside) {
            val level = RampMath.blend(plan, phaseNow, window, now)
            val elgato = plan.targets.filter { it.kind == "elgato" }
            val hue = plan.targets.filter { it.kind != "elgato" }
            if (!hueScheduled && hue.isNotEmpty()) {
                // The bridge interpolates autonomously until the next exact checkpoint.
                val huePlan = plan.copy(targets = hue)
                val until = minOf(window.endMillis, now + RampMath.CHECKPOINT_MS)
                RampLights.send(huePlan, level, 0)
                val seconds = ((until - now) / 1000).toInt().coerceAtLeast(1)
                RampLights.send(huePlan, RampMath.blend(plan, phaseNow, window, until), seconds)
                hueScheduled = true
            }
            if (elgato.isEmpty()) return Tick.Stop
            if (lastLevel != level) {
                RampLights.send(plan.copy(targets = elgato), level, 0)
                lastLevel = level
            }
            return Tick.Continue
        }

        if (RampStore.epoch() != seen) return Tick.Ignore
        val sinceEnd = now - window.previousEndMillis
        if (window.previousEndMillis > 0L && sinceEnd >= 0L && sinceEnd <= RampMath.FINISH_GRACE_MS) {
            RampLights.send(plan, RampMath.endBrightness(plan, phaseNow), 1)
        }
        if (!RampStore.clearActiveIfCurrent(this, seen)) return Tick.Ignore
        return Tick.Reschedule
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT < 26) return
        val manager = getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(CHANNEL_ID, "Light schedule", NotificationManager.IMPORTANCE_LOW)
        channel.setSound(null, null)
        channel.enableVibration(false)
        channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        channel.setShowBadge(false)
        manager.createNotificationChannel(channel)
    }

    private fun notification(title: String): Notification {
        val views = RemoteViews(packageName, R.layout.notification_ramp)
        views.setTextViewText(R.id.ramp_title, title)
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(title)
            .setCustomContentView(views)
            .setStyle(NotificationCompat.DecoratedCustomViewStyle())
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setOngoing(true)
            .setSilent(true)
            .setOnlyAlertOnce(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .build()
    }

    private enum class Tick { Continue, Reschedule, Ignore, Stop }

    companion object {
        private const val TAG = "LightRamp"
        private const val CHANNEL_ID = "light_schedule"
        private const val NOTIFICATION_ID = 4101
        const val EXTRA_PHASE = "phase"

        fun start(context: Context, phase: String) {
            val intent = Intent(context, RampService::class.java).putExtra(EXTRA_PHASE, phase)
            ContextCompat.startForegroundService(context, intent)
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, RampService::class.java))
        }
    }
}
