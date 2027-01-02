package io.github.chimaozonwoye.justincase

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator

/**
 * Makes the sound for someone who was chosen. It plays as an alarm, which Do Not
 * Disturb and vibrate mode both let through, and only borrows the alarm volume
 * while it plays.
 */
object Alert {
    private const val RING_FOR = 45_000L
    private const val MESSAGE_GAP = 2_500L
    private const val MESSAGE_TIMES = 3

    private val main = Handler(Looper.getMainLooper())
    private val sounds = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
    // Marks what this alert has planned, so stopping it never drops a new one.
    private val LATER = Any()

    private var playing: Ringtone? = null

    var ringing = false
        private set

    fun call(context: Context) = main.post {
        if (ringing) return@post
        stop(context)
        ringing = true
        louder(context)
        play(context, RingtoneManager.TYPE_RINGTONE, loop = true)
        buzz(context, longArrayOf(0, 800, 800), repeat = 0)
        main.postDelayed({ stop(context) }, LATER, RING_FOR)
    }

    fun message(context: Context) = main.post {
        if (ringing) return@post
        stop(context)
        louder(context)
        // One short sound is easy to miss from a distance.
        repeat(MESSAGE_TIMES) { time ->
            main.postDelayed({
                play(context, RingtoneManager.TYPE_NOTIFICATION, loop = false)
                buzz(context, longArrayOf(0, 250, 150, 250), repeat = -1)
            }, LATER, time * MESSAGE_GAP)
        }
        main.postDelayed({ stop(context) }, LATER, MESSAGE_TIMES * MESSAGE_GAP)
    }

    fun end(context: Context) = main.post { stop(context) }

    private fun stop(context: Context) {
        main.removeCallbacksAndMessages(LATER)
        ringing = false
        playing?.stop()
        playing = null
        context.getSystemService(Vibrator::class.java).cancel()
        restore(context)
    }

    /** Also runs at the start of a session, in case the phone died mid-ring. */
    fun restore(context: Context) {
        val store = Store(context)
        store.volume?.let { attempt("volume") { audio(context).setStreamVolume(AudioManager.STREAM_ALARM, it, 0) } }
        store.volume = null
    }

    private fun louder(context: Context) = attempt("volume") {
        val audio = audio(context)
        Store(context).volume = audio.getStreamVolume(AudioManager.STREAM_ALARM)
        audio.setStreamVolume(AudioManager.STREAM_ALARM, audio.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0)
    }

    // The person's own sound, or the alarm sound if they have set it to silent.
    private fun play(context: Context, type: Int, loop: Boolean) = attempt("sound") {
        val sound = RingtoneManager.getActualDefaultRingtoneUri(context, type)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        playing?.stop()
        playing = RingtoneManager.getRingtone(context, sound)?.apply {
            audioAttributes = sounds
            isLooping = loop
            play()
        }
    }

    private fun buzz(context: Context, pattern: LongArray, repeat: Int) = attempt("vibration") {
        val vibrator = context.getSystemService(Vibrator::class.java)
        val effect = VibrationEffect.createWaveform(pattern, repeat)
        if (Build.VERSION.SDK_INT >= 33) {
            vibrator.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
        } else {
            vibrator.vibrate(effect, sounds)
        }
    }

    private fun audio(context: Context) = context.getSystemService(AudioManager::class.java)
}
