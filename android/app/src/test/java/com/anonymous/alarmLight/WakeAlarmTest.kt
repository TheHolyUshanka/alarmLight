package com.anonymous.alarmLight

import android.app.AlarmManager
import android.app.Application
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Looper
import android.view.MotionEvent
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlarmManager
import org.robolectric.shadows.ShadowMediaPlayer
import java.util.concurrent.TimeUnit

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33], application = Application::class)
class WakeAlarmTest {
    private val app = RuntimeEnvironment.getApplication()
    private val alarms = app.getSystemService(AlarmManager::class.java)

    @Test fun dailyScheduleReportsFailureAndRetainsSelectedToneForRetry() {
        ShadowAlarmManager.setCanScheduleExactAlarms(false)
        val raw = """{"enabled":true,"wakeUp":480,"alarmTone":"content://media/internal/audio/media/108"}"""
        assertFalse(RampScheduler.saveAndApply(app, raw))
        val saved = requireNotNull(RampStore.readPlan(app))
        assertEquals("content://media/internal/audio/media/108", AlarmTones.uri(saved.alarmTone).toString())
        assertNull(alarms.nextAlarmClock)
        ShadowAlarmManager.setCanScheduleExactAlarms(true)
        assertTrue(RampScheduler.scheduleWake(app))
        assertNotNull(alarms.nextAlarmClock)
    }

    @Test fun legacyPlansUseVioletAndForeignToneUrisAreRejected() {
        assertEquals("violet", RampPlan.parse("{}")?.alarmTone)
        assertEquals(android.provider.Settings.System.DEFAULT_ALARM_ALERT_URI, AlarmTones.uri("default"))
        for (invalid in listOf("file:///song", "https://example.com/song", "content://other/audio/12")) {
            assertTrue(runCatching { AlarmTones.uri(invalid) }.isFailure)
        }
    }

    @Test fun sharedFadeCasesMatchTheDial() {
        val cases = org.json.JSONArray(requireNotNull(javaClass.getResourceAsStream("/schedules.json")).bufferedReader().readText())
        for (i in 0 until cases.length()) {
            val row = cases.getJSONObject(i)
            val plan = requireNotNull(RampPlan.parse(row.toString()))
            val now = System.currentTimeMillis()
            assertEquals(row.getInt("dim"), RampMath.describe(plan, RampMath.PHASE_DIM, now).durationMinutes)
            assertEquals(row.getInt("brighten"), RampMath.describe(plan, RampMath.PHASE_BRIGHTEN, now).durationMinutes)
        }
    }

    @Test fun audioFallbackCanBeStoppedWhilePreparing() {
        ShadowMediaPlayer.setMediaInfoProvider { ShadowMediaPlayer.MediaInfo(20000, 50) }
        val players = mutableListOf<MediaPlayer>()
        ShadowMediaPlayer.setCreateListener { player, _ -> players.add(player) }
        val sound = AlarmSound()
        sound.play(app, 60, "invalid")
        assertTrue(players.size >= 2)
        sound.stop()
        shadowOf(Looper.getMainLooper()).idleFor(6, TimeUnit.SECONDS)
        assertTrue(players.all { shadowOf(it).state == ShadowMediaPlayer.State.END })
    }

    @Test fun disablingAlarmLightsKeepsWakeAndSelectedTargets() {
        ShadowAlarmManager.setCanScheduleExactAlarms(true)
        val raw = """{"enabled":true,"wakeUp":480,"bedtime":0,"alarmVolume":63,
            "targets":[{"kind":"elgato","ip":"127.0.0.1"}]}"""
        val original = requireNotNull(RampPlan.parse(raw))
        assertTrue(original.lightsEnabled)
        RampStore.savePlan(app, raw)
        RampScheduler.scheduleWake(app)
        val wake = alarms.nextAlarmClock.triggerTime
        RampStore.setActive(app, RampMath.PHASE_BRIGHTEN, wake)
        val disabled = org.json.JSONObject(raw).put("lightsEnabled", false).toString()
        RampScheduler.saveAndApply(app, disabled)
        val done = java.util.concurrent.CountDownLatch(1)
        RampScheduler.apply(app) { done.countDown() }
        assertTrue(done.await(5, TimeUnit.SECONDS))
        assertEquals(original.copy(lightsEnabled = false), RampStore.readPlan(app))
        assertEquals("", RampStore.activePhase(app))
        assertEquals(wake, alarms.nextAlarmClock.triggerTime)
        val intent = shadowOf(shadowOf(alarms).scheduledAlarms.single().operation).savedIntent
        AlarmReceiver().onReceive(app, intent)
        assertEquals(WakeAlarmService::class.java.name, shadowOf(app).nextStartedService.component?.className)
    }

    @Test fun napLightsCaptureAndRestoreMixedHueRoom() {
        val server = com.sun.net.httpserver.HttpServer.create(java.net.InetSocketAddress("127.0.0.1", 0), 0)
        val writes = java.util.concurrent.ConcurrentHashMap<String, org.json.JSONObject>()
        server.createContext("/api/test/") { exchange ->
            val path = exchange.requestURI.path.removePrefix("/api/test/")
            if (exchange.requestMethod == "PUT") {
                writes[path] = org.json.JSONObject(exchange.requestBody.bufferedReader().readText())
            }
            val body = when (path) {
                "lights" -> """{"1":{"state":{"bri":50}},"2":{"state":{"bri":220}}}"""
                "groups/1" -> """{"lights":["1","2"]}"""
                else -> "[]"
            }.toByteArray()
            exchange.sendResponseHeaders(200, body.size.toLong())
            exchange.responseBody.use { it.write(body) }
        }
        server.start()
        try {
            val plan = requireNotNull(RampPlan.parse("""{"brightenStartBrightness":10,"brightenEndBrightness":80,
                "targets":[{"kind":"hue-room","ip":"127.0.0.1","port":${server.address.port},"username":"test","groupId":"1"}]}"""))
            val levels = RampLights.snapshot(plan)
            RampLights.send(plan, 80, 900)
            assertEquals(9000, writes.getValue("groups/1/action").getInt("transitiontime"))
            RampLights.stopHueFade(plan)
            assertEquals(0, writes.getValue("groups/1/action").getInt("bri_inc"))
            RampLights.power(plan, false)
            assertFalse(writes.getValue("groups/1/action").getBoolean("on"))
            val half = NapAlarm.interpolate(plan.brightenStartBrightness, plan.brightenEndBrightness, 0.5)
            assertEquals(45, half)
            RampLights.send(plan, half, 5)
            assertTrue(writes.getValue("groups/1/action").getBoolean("on"))
            RampLights.restoreLevels(plan, levels, 0.5, 5)
            assertEquals(127, writes.getValue("lights/1/state").getInt("bri"))
            assertEquals(212, writes.getValue("lights/2/state").getInt("bri"))
            RampLights.restoreLevels(plan, levels, 1.0, 0)
            assertEquals(50, writes.getValue("lights/1/state").getInt("bri"))
            assertEquals(220, writes.getValue("lights/2/state").getInt("bri"))
        } finally {
            server.stop(0)
        }
    }

    @Test fun napWithDailyAlarmDisabledUsesRealWakeServiceOnce() {
        ShadowAlarmManager.setCanScheduleExactAlarms(true)
        RampStore.savePlan(app, """{"enabled":false,"alarmVolume":63,"targets":[]}""")
        val now = System.currentTimeMillis()
        val end = NapAlarm.start(app, 120)
        assertTrue(end in (now + 7200000)..(System.currentTimeMillis() + 7200000))
        NapAlarm.restore(app)
        val alarm = shadowOf(alarms).scheduledAlarms.single()
        assertNotNull(alarm.alarmClockInfo)
        val intent = shadowOf(alarm.operation).savedIntent
        AlarmReceiver().onReceive(app, intent)
        assertEquals(0L, NapAlarm.deadline(app))
        val service = shadowOf(app).nextStartedService
        assertEquals(WakeAlarmService::class.java.name, service.component?.className)
        assertEquals(NapAlarm.ACTION, service.action)
        assertFalse(service.hasExtra(WakeScreen.EXTRA_TEST_VOLUME))
        AlarmReceiver().onReceive(app, intent)
        assertNull(shadowOf(app).nextStartedService)
    }

    @Test fun cancellationRemovesTimerButKeepsTenSecondRecovery() {
        ShadowAlarmManager.setCanScheduleExactAlarms(true)
        RampStore.savePlan(app, """{"targets":[{"kind":"hue-selection","ip":"127.0.0.1","port":1}]}""")
        NapAlarm.start(app, 10)
        NapAlarm.finish(app, false, cancelled = true)
        assertNull(alarms.nextAlarmClock)
        assertEquals(0L, NapAlarm.deadline(app))
        assertTrue(NapAlarm.active(app))
        val state = app.getSharedPreferences("nap", 0)
        assertEquals(10_000L, state.getLong("fade", 0))
        assertEquals(1, state.getInt("restoreFrom", 0))
        state.edit().putLong("elapsed", android.os.SystemClock.elapsedRealtime() - 10_001L).apply()
        assertFalse(NapAlarm.tick(app))
        assertFalse(NapAlarm.active(app))
    }

    @Test fun cancelNapPreservesDailyAlarmAndRejectsLateDelivery() {
        ShadowAlarmManager.setCanScheduleExactAlarms(true)
        RampStore.savePlan(app, """{"enabled":true,"wakeUp":480,"targets":[]}""")
        RampScheduler.scheduleWake(app)
        val daily = alarms.nextAlarmClock.triggerTime
        NapAlarm.start(app, 10)
        val intent = shadowOf(alarms).scheduledAlarms.map { shadowOf(it.operation).savedIntent }
            .single { it.action == NapAlarm.ACTION }
        NapAlarm.finish(app, false)
        assertEquals(1, shadowOf(alarms).scheduledAlarms.size)
        assertEquals(daily, alarms.nextAlarmClock.triggerTime)
        AlarmReceiver().onReceive(app, intent)
        assertNull(shadowOf(app).nextStartedService)
    }

    @Test fun napRejectsInvalidDurationsAndMissingPermission() {
        RampStore.savePlan(app, """{"enabled":true,"targets":[]}""")
        ShadowAlarmManager.setCanScheduleExactAlarms(false)
        assertTrue(runCatching { NapAlarm.start(app, 10) }.isFailure)
        ShadowAlarmManager.setCanScheduleExactAlarms(true)
        for (minutes in listOf(0, -1, 9, 121)) assertTrue(runCatching { NapAlarm.start(app, minutes) }.isFailure)
        assertEquals(150000L, NapAlarm.fadeDuration(10))
        assertEquals(225000L, NapAlarm.fadeDuration(15))
        assertEquals(300000L, NapAlarm.fadeDuration(20))
        assertEquals(300000L, NapAlarm.fadeDuration(120))
        assertFalse(NapAlarm.active(app))
        assertNull(alarms.nextAlarmClock)
    }

    @Test fun testAndMorningUseSeparateAlarmClocksWithoutLights() {
        ShadowAlarmManager.setCanScheduleExactAlarms(true)
        RampStore.savePlan(app, """{"enabled":true,"wakeUp":480,"alarmVolume":63,"targets":[]}""")
        RampScheduler.scheduleWake(app)
        val morning = requireNotNull(alarms.nextAlarmClock)
        val before = System.currentTimeMillis()
        assertTrue(RampScheduler.scheduleTest(app, 42))
        val registered = shadowOf(alarms).scheduledAlarms
        assertEquals(2, registered.size)
        val test = registered.single { shadowOf(it.operation).savedIntent.hasExtra(WakeScreen.EXTRA_TEST_VOLUME) }
        assertNotNull(test.alarmClockInfo)
        assertTrue(test.triggerAtMs in (before + 10_000)..(System.currentTimeMillis() + 10_000))
        val receiver = AlarmReceiver()
        receiver.onReceive(app, shadowOf(test.operation).savedIntent)
        val preview = shadowOf(app).nextStartedService
        assertEquals(WakeAlarmService::class.java.name, preview.component?.className)
        assertEquals(42, preview.getIntExtra(WakeScreen.EXTRA_TEST_VOLUME, -1))
        RampScheduler.cancelTest(app)
        assertEquals(morning.triggerTime, alarms.nextAlarmClock.triggerTime)
        val daily = shadowOf(alarms).scheduledAlarms.single()
        receiver.onReceive(app, shadowOf(daily.operation).savedIntent)
        val wake = shadowOf(app).nextStartedService
        assertEquals(preview.component, wake.component)
        assertFalse(wake.hasExtra(WakeScreen.EXTRA_TEST_VOLUME))
        assertNotNull(alarms.nextAlarmClock)
    }

    @Test fun missingExactPermissionDoesNotReportSuccess() {
        ShadowAlarmManager.setCanScheduleExactAlarms(false)
        assertEquals("exact", WakeScreen.readiness(app, 50))
        assertFalse(RampScheduler.scheduleTest(app, 50))
        assertNull(alarms.nextAlarmClock)
    }

    @Test fun testChecksTheAppAndSystemVolumesSeparately() {
        ShadowAlarmManager.setCanScheduleExactAlarms(true)
        val audio = app.getSystemService(AudioManager::class.java)
        audio.setStreamVolume(AudioManager.STREAM_ALARM, 3, 0)
        assertEquals("ready", WakeScreen.readiness(app, 55))
        assertEquals("muted", WakeScreen.readiness(app, 0))
        audio.setStreamVolume(AudioManager.STREAM_ALARM, 0, 0)
        assertEquals("system_muted", WakeScreen.readiness(app, 55))
    }

    @Test fun testDetectsBlockedNotificationsAndSilentAlarmCategory() {
        ShadowAlarmManager.setCanScheduleExactAlarms(true)
        val notifications = app.getSystemService(NotificationManager::class.java)
        shadowOf(notifications).setNotificationsEnabled(false)
        assertEquals("notifications", WakeScreen.readiness(app, 50))
        shadowOf(notifications).setNotificationsEnabled(true)
        notifications.createNotificationChannel(
            NotificationChannel(WakeScreen.CHANNEL_ID, "Alarm", NotificationManager.IMPORTANCE_LOW),
        )
        assertEquals("channel", WakeScreen.readiness(app, 50))
    }

    @Test fun testPlaysCurrentSliderVolumeEvenWhenDailyAlarmIsOff() {
        val selected = "content://media/internal/audio/media/108"
        RampStore.savePlan(app, """{"enabled":false,"alarmVolume":0,"alarmTone":"$selected"}""")
        lateinit var audio: MediaPlayer
        ShadowMediaPlayer.setCreateListener { player, _ -> audio = player }
        ShadowMediaPlayer.setMediaInfoProvider { ShadowMediaPlayer.MediaInfo(137000, 10) }
        val service = Robolectric.buildService(WakeAlarmService::class.java).create()
        try {
            val intent = Intent(app, WakeAlarmService::class.java).putExtra(WakeScreen.EXTRA_TEST_VOLUME, 47)
            service.get().onStartCommand(intent, 0, 1)
            shadowOf(Looper.getMainLooper()).idleFor(100, TimeUnit.MILLISECONDS)
            assertTrue(audio.isPlaying)
            assertEquals(selected, shadowOf(audio).sourceUri.toString())
            assertEquals(0.47f, shadowOf(audio).leftVolume, 0.001f)
            RampScheduler.cancelTest(app)
            assertEquals(WakeAlarmService::class.java.name, shadowOf(app).nextStoppedService.component?.className)
        } finally {
            service.destroy()
        }
    }

    @Test fun disablingTheAlarmRemovesOnlyTheMorningTrigger() {
        ShadowAlarmManager.setCanScheduleExactAlarms(true)
        RampScheduler.scheduleWake(app, RampPlan.parse("""{"enabled":true,"wakeUp":390}"""))
        assertTrue(RampScheduler.scheduleTest(app, 65))
        RampScheduler.scheduleWake(app, RampPlan.parse("""{"enabled":false,"wakeUp":390}"""))
        val remaining = shadowOf(alarms).scheduledAlarms.single()
        assertTrue(shadowOf(remaining.operation).savedIntent.hasExtra(WakeScreen.EXTRA_TEST_VOLUME))
    }

    @Test fun alarmNotificationOpensTheSwipeScreenAndOffersStop() {
        val notification = WakeScreen.notification(app)
        assertEquals(Notification.CATEGORY_ALARM, notification.category)
        val open = shadowOf(notification.fullScreenIntent).savedIntent
        assertEquals(AlarmActivity::class.java.name, open.component?.className)
        assertEquals(WakeScreen.ACTION_DISMISS, shadowOf(notification.actions.single().actionIntent).savedIntent.action)
    }

    @Test fun morningPlaysSavedVolumeAndReleasesAudioOnDismissal() {
        RampStore.savePlan(app, """{"enabled":true,"wakeUp":480,"alarmVolume":63}""")
        lateinit var audio: MediaPlayer
        ShadowMediaPlayer.setCreateListener { player, _ -> audio = player }
        ShadowMediaPlayer.setMediaInfoProvider { ShadowMediaPlayer.MediaInfo(137000, 10) }
        val service = Robolectric.buildService(WakeAlarmService::class.java).create()
        try {
            service.get().onStartCommand(Intent(app, WakeAlarmService::class.java), 0, 1)
            shadowOf(Looper.getMainLooper()).idleFor(100, TimeUnit.MILLISECONDS)
            assertEquals(NoiseService::class.java.name, shadowOf(app).nextStoppedService.component?.className)
            assertTrue(WakeAlarmService.ringing)
            assertTrue(audio.isPlaying)
            assertTrue(audio.isLooping)
            assertEquals(0.63f, shadowOf(audio).leftVolume, 0.001f)
            val screen = Robolectric.buildActivity(AlarmActivity::class.java).setup()
            screen.get().findViewById<AlarmSwipeView>(R.id.alarm_swipe).performClick()
            assertEquals(WakeAlarmService::class.java.name, shadowOf(app).nextStoppedService.component?.className)
            screen.pause().stop().destroy()
        } finally {
            service.destroy()
        }
        assertFalse(WakeAlarmService.ringing)
        assertEquals(ShadowMediaPlayer.State.END, shadowOf(audio).state)
    }

    @Test fun shortDragsStayOpenAndFastSwipesDismiss() {
        val bar = AlarmSwipeView(app)
        bar.layout(0, 0, 400, 80)
        var dismissals = 0
        bar.onDismiss = { dismissals++ }
        fun swipe(end: Float) {
            bar.onTouchEvent(MotionEvent.obtain(0, 0, MotionEvent.ACTION_DOWN, 40f, 40f, 0))
            bar.onTouchEvent(MotionEvent.obtain(0, 90, MotionEvent.ACTION_UP, end, 40f, 0))
            shadowOf(Looper.getMainLooper()).idleFor(500, TimeUnit.MILLISECONDS)
        }
        swipe(120f)
        assertEquals(0, dismissals)
        swipe(345f)
        assertEquals(1, dismissals)
    }
}
