package com.anonymous.alarmLight

import android.app.*
import android.content.Context
import android.content.Intent
import android.media.*
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.*
import androidx.core.content.ContextCompat

/** Playback, the sleep timer and lock-screen controls share the service lifetime. */
class NoiseService : Service() {
    private val timer = Handler(Looper.getMainLooper())
    private var player: MediaPlayer? = null
    private lateinit var session: MediaSession
    private var focus: AudioFocusRequest? = null
    private var track = ""
    private var ready = false
    private var deadline = 0L
    private val attributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build()

    override fun onCreate() {
        super.onCreate()
        session = MediaSession(this, "White noise")
        session.setCallback(object : MediaSession.Callback() {
            override fun onStop() = stopSelf()
            override fun onPause() = pause()
            override fun onPlay() = resume()
        })
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager::class.java).createNotificationChannel(
                NotificationChannel(CHANNEL, "White noise", NotificationManager.IMPORTANCE_LOW)
            )
        }
    }

    private fun updateState(playing: Boolean) {
        running = playing
        onChange?.invoke(playing)
        val state = if (playing) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED
        session.setPlaybackState(PlaybackState.Builder()
            .setActions(PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_STOP)
            .setState(state, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f).build())
    }

    private fun pause() {
        if (ready) player?.pause()
        updateState(false)
    }

    private fun resume() {
        if (!ready || WakeAlarmService.ringing || System.currentTimeMillis() >= deadline) return stopSelf()
        try {
            player?.start()
            updateState(true)
        } catch (_: IllegalStateException) {
            stopSelf()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val name = intent?.getStringExtra("sound")
        val file = tracks[name]
        if (intent == null || name == null || file == null || WakeAlarmService.ringing) {
            stopSelf()
            return START_NOT_STICKY
        }
        try {
            val stop = PendingIntent.getBroadcast(this, 4210,
                Intent(this, AlarmReceiver::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE)
            val open = PendingIntent.getActivity(this, 4211, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
            @Suppress("DEPRECATION")
            val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CHANNEL) else Notification.Builder(this)
            startForeground(4210, builder.setContentTitle(name).setContentText("White noise")
                .setContentIntent(open).setSmallIcon(android.R.drawable.ic_media_play)
                .setStyle(Notification.MediaStyle().setMediaSession(session.sessionToken).setShowActionsInCompactView(0))
                .addAction(Notification.Action.Builder(android.R.drawable.ic_media_pause, "Stop", stop).build())
                .setOngoing(true).build())
            deadline = intent.getLongExtra("deadline", 0)
            timer.removeCallbacksAndMessages(null)
            timer.postDelayed({ stopSelf() }, (deadline - System.currentTimeMillis()).coerceAtLeast(0))
            val gain = intent.getIntExtra("volume", 35).coerceIn(0, 100) / 100f
            if (name == track && player != null) {
                player?.setVolume(gain, gain)
                if (ready && !running) resume()
                return START_NOT_STICKY
            }
            if (Build.VERSION.SDK_INT >= 26 && focus == null) {
                val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(attributes)
                    .setOnAudioFocusChangeListener { change -> if (change < 0) stopSelf() }
                    .build()
                focus = request
                check(getSystemService(AudioManager::class.java).requestAudioFocus(request) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED)
            }
            track = name
            session.setMetadata(MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, name).build())
            session.isActive = true
            ready = false
            player?.release()
            val audio = MediaPlayer()
            player = audio
            audio.setAudioAttributes(attributes)
            audio.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK)
            assets.openFd(file).use { audio.setDataSource(it.fileDescriptor, it.startOffset, it.length) }
            audio.isLooping = true
            audio.setVolume(gain, gain)
            audio.setOnErrorListener { failed, _, _ -> if (failed === player) stopSelf(); true }
            audio.setOnPreparedListener {
                if (it === player) {
                    ready = true
                    resume()
                }
            }
            audio.prepareAsync()
        } catch (_: Exception) {
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        timer.removeCallbacksAndMessages(null)
        player?.release()
        player = null
        if (Build.VERSION.SDK_INT >= 26) focus?.let { getSystemService(AudioManager::class.java).abandonAudioFocusRequest(it) }
        session.release()
        running = false
        onChange?.invoke(false)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?) = null

    companion object {
        const val STOP = "com.anonymous.alarmLight.STOP_NOISE"
        private const val CHANNEL = "white_noise"
        private val tracks = mapOf("Rain" to "rain.mp3", "Ocean" to "ocean.mp3", "Wind" to "wind.mp3", "White noise" to "white.mp3")
        @Volatile var running = false
            private set
        @Volatile var onChange: ((Boolean) -> Unit)? = null

        fun stop(context: Context) { context.stopService(Intent(context, NoiseService::class.java)) }

        fun play(context: Context, sound: String, volume: Int, deadline: Long) {
            require(sound in tracks)
            ContextCompat.startForegroundService(context, Intent(context, NoiseService::class.java)
                .putExtra("sound", sound).putExtra("volume", volume).putExtra("deadline", deadline))
        }
    }
}
