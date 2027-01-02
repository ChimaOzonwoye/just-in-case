package io.github.chimaozonwoye.justincase

import android.app.AutomaticZenRule
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.net.Uri
import android.os.Build
import android.service.notification.Condition
import android.service.notification.ZenPolicy
import android.util.Log

/**
 * Silences the phone with a Do Not Disturb rule that belongs to this app, so
 * the person's own Do Not Disturb settings are never changed. Alarms stay on,
 * and Alert uses that to sound for the people who were chosen.
 */
class Quiet(private val context: Context) {
    private val notifications = context.getSystemService(NotificationManager::class.java)
    private val store = Store(context)

    val allowed: Boolean get() = notifications.isNotificationPolicyAccessGranted
    val on: Boolean
        get() = notifications.currentInterruptionFilter.let {
            it != NotificationManager.INTERRUPTION_FILTER_ALL && it != NotificationManager.INTERRUPTION_FILTER_UNKNOWN
        }

    /** True when another setting silences even alarms, so no alert could be heard. */
    val total: Boolean
        get() = when (notifications.currentInterruptionFilter) {
            NotificationManager.INTERRUPTION_FILTER_NONE -> true
            NotificationManager.INTERRUPTION_FILTER_PRIORITY -> Build.VERSION.SDK_INT >= 30 &&
                notifications.consolidatedNotificationPolicy.priorityCategories and
                NotificationManager.Policy.PRIORITY_CATEGORY_ALARMS == 0
            else -> false
        }

    /** Returns what went wrong, or null. */
    fun start(): String? {
        if (!allowed) return null
        return attempt("rule") {
            val rule = rule()
            val id = findRule()?.also { notifications.updateAutomaticZenRule(it, rule) }
                ?: notifications.addAutomaticZenRule(rule).also { store.ruleId = it }
            setState(id, Condition.STATE_TRUE)
        }?.let { refused ->
            // Some phones may refuse the rule. Alarms only does the same job, but it
            // replaces whatever was on, so it is used only when nothing was.
            if (on) refused
            else attempt("alarms only") {
                notifications.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS)
                store.alarmsOnly = true
            }
        }
    }

    fun stop(): String? = attempt("rule off") {
        if (store.alarmsOnly) {
            store.alarmsOnly = false
            notifications.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL)
        }
        findRule()?.let { setState(it, Condition.STATE_FALSE) }
    }

    private fun findRule(): String? = store.ruleId?.takeIf { notifications.getAutomaticZenRule(it) != null }

    private fun setState(id: String, state: Int) = notifications.setAutomaticZenRuleState(
        id,
        if (Build.VERSION.SDK_INT >= 35) Condition(CONDITION, "", state, Condition.SOURCE_USER_ACTION)
        else Condition(CONDITION, "", state),
    )

    private fun rule() = AutomaticZenRule(
        context.getString(R.string.app_name),
        null,
        ComponentName(context, MainActivity::class.java),
        CONDITION,
        ZenPolicy.Builder()
            .disallowAllSounds()
            .allowAlarms(true)
            .allowMedia(true)
            .allowRepeatCallers(false)
            .build(),
        NotificationManager.INTERRUPTION_FILTER_PRIORITY,
        true,
    )

    private companion object {
        val CONDITION: Uri = Uri.parse("condition://io.github.chimaozonwoye.justincase/session")
    }
}

/** Phones differ. One part failing must not stop the rest. Returns what failed. */
fun attempt(what: String, action: () -> Unit): String? = try {
    action()
    null
} catch (error: Exception) {
    Log.w("JustInCase", what, error)
    "$what: ${error.javaClass.simpleName}: ${error.message}"
}
