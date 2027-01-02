package io.github.chimaozonwoye.justincase

import android.app.Notification
import android.app.Person
import android.os.Build
import android.os.Bundle
import android.service.notification.StatusBarNotification
import android.telephony.PhoneNumberUtils
import java.text.Normalizer

/** What a notification is, as far as a session cares. */
enum class Kind { INCOMING_CALL, MESSAGE, OTHER }

fun StatusBarNotification.kind(): Kind {
    val isCall = notification.category == Notification.CATEGORY_CALL
    val type = notification.extras.getInt("android.callType", 0)
    return when {
        // Call screens mark a ringing call this way. A call in progress has neither.
        isCall && (type == INCOMING || type == 0 && notification.fullScreenIntent != null) -> Kind.INCOMING_CALL
        isCall || notification.category == MISSED_CALL || isOngoing || notification.flags and Notification.FLAG_GROUP_SUMMARY != 0 -> Kind.OTHER
        else -> Kind.MESSAGE
    }
}

/**
 * Finds the chosen person a notification is from, by the name the app shows.
 * Group chats do not count, even when a chosen person is the one writing.
 */
fun Notification.sender(chosen: List<String>): String? {
    if (extras.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION)) return null
    val conversation = plain(extras.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE))
    // Some apps name a group without marking it as one.
    if (conversation.isNotEmpty()) return chosen.find { plain(it) == conversation }
    val shown = buildList {
        add(extras.getCharSequence(Notification.EXTRA_TITLE))
        add(extras.getCharSequence(Notification.EXTRA_TITLE_BIG))
        add(extras.person("android.callPerson")?.name)
        // Some apps put their own name in the title and "name: message" below it.
        add(extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.substringBefore(": ", ""))
        val messages = extras.getParcelableArray(Notification.EXTRA_MESSAGES)
        val last = messages?.lastOrNull() as? Bundle
        add(last?.getCharSequence("sender") ?: last?.person("sender_person")?.name)
    }.map { plain(it) }.filter { it.isNotEmpty() }
    return chosen.find { plain(it) in shown }
}

@Suppress("DEPRECATION")
private fun Bundle.person(key: String): Person? =
    if (Build.VERSION.SDK_INT >= 28) getParcelable<Person>(key) else null

/** Ignores case, accents, emoji, a leading @, and counts such as "(3 messages)". */
fun plain(name: CharSequence?): String =
    Normalizer.normalize(name?.toString().orEmpty(), Normalizer.Form.NFKD)
        .replace(Regex("\\s*\\(\\d+[^)]*\\)\\s*$"), "")
        .filter { it.isLetterOrDigit() || it in " ._-" }
        .trim().replace(Regex("\\s+"), " ").lowercase()

// Loose on purpose. Numbers are saved with and without a country code, and
// ringing once too often is better than missing someone.
@Suppress("DEPRECATION")
fun whoIs(number: String?, chosen: List<String>, contacts: Map<String, List<String>>): String? =
    if (number.isNullOrEmpty()) null
    else chosen.find { name -> contacts[name].orEmpty().any { PhoneNumberUtils.compare(it, number) } }

private const val INCOMING = 1
private const val MISSED_CALL = "missed_call"
