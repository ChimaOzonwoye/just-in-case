package io.github.chimaozonwoye.justincase

import android.app.AutomaticZenRule
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.service.notification.Condition
import android.service.notification.ZenPolicy

/**
 * Silences the phone with a Do Not Disturb rule that belongs to this app, so
 * the person's own Do Not Disturb settings are never changed.
 */
class Quiet(private val context: Context) {
    private val notifications = context.getSystemService(NotificationManager::class.java)
    private val audio = context.getSystemService(AudioManager::class.java)
    private val store = Store(context)

    val allowed: Boolean get() = notifications.isNotificationPolicyAccessGranted
    val on: Boolean
        get() = notifications.currentInterruptionFilter.let {
            it != NotificationManager.INTERRUPTION_FILTER_ALL && it != NotificationManager.INTERRUPTION_FILTER_UNKNOWN
        }

    fun start(anyoneCanRing: Boolean) {
        if (!allowed) return
        if (anyoneCanRing) ringerUp()
        val rule = rule(anyoneCanRing)
        val id = store.ruleId?.takeIf { notifications.getAutomaticZenRule(it) != null }
            ?.also { notifications.updateAutomaticZenRule(it, rule) }
            ?: notifications.addAutomaticZenRule(rule).also { store.ruleId = it }
        notifications.setAutomaticZenRuleState(id, condition(Condition.STATE_TRUE))
    }

    fun stop() {
        if (!allowed) return
        store.ruleId?.takeIf { notifications.getAutomaticZenRule(it) != null }
            ?.let { notifications.setAutomaticZenRuleState(it, condition(Condition.STATE_FALSE)) }
        store.ringer?.let { (mode, volume) ->
            audio.setStreamVolume(AudioManager.STREAM_RING, volume, 0)
            audio.ringerMode = mode
        }
        store.ringer = null
    }

    /** Asks Android whether this number would ring now. Another rule can still block it. */
    fun lets(number: String): Boolean = try {
        Build.VERSION.SDK_INT < 33 || notifications.matchesCallFilter(Uri.fromParts("tel", number, null))
    } catch (_: SecurityException) {
        true
    }

    private fun ringerUp() {
        if (store.ringer == null) {
            store.ringer = audio.ringerMode to audio.getStreamVolume(AudioManager.STREAM_RING)
        }
        audio.ringerMode = AudioManager.RINGER_MODE_NORMAL
        audio.setStreamVolume(AudioManager.STREAM_RING, audio.getStreamMaxVolume(AudioManager.STREAM_RING), 0)
    }

    // Android can let in "contacts" but not one named person. This lets contacts
    // in, and CallFilter then silences the ones who were not chosen.
    private fun rule(anyoneCanRing: Boolean) = AutomaticZenRule(
        context.getString(R.string.app_name),
        null,
        ComponentName(context, MainActivity::class.java),
        CONDITION,
        ZenPolicy.Builder()
            .disallowAllSounds()
            .allowAlarms(true)
            .allowMedia(true)
            .allowCalls(if (anyoneCanRing) ZenPolicy.PEOPLE_TYPE_CONTACTS else ZenPolicy.PEOPLE_TYPE_NONE)
            .allowMessages(ZenPolicy.PEOPLE_TYPE_NONE)
            .allowRepeatCallers(false)
            .build(),
        NotificationManager.INTERRUPTION_FILTER_PRIORITY,
        true,
    )

    private fun condition(state: Int) =
        if (Build.VERSION.SDK_INT >= 35) Condition(CONDITION, "", state, Condition.SOURCE_USER_ACTION)
        else Condition(CONDITION, "", state)

    private companion object {
        val CONDITION: Uri = Uri.parse("condition://io.github.chimaozonwoye.justincase/session")
    }
}
