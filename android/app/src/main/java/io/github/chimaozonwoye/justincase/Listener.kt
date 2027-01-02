package io.github.chimaozonwoye.justincase

import android.app.Notification
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.telephony.TelephonyManager

/**
 * Sees notifications as they arrive, during a session only, and sounds an alert
 * for the people who were chosen. It reads who a notification is from. What it
 * says is never stored.
 */
class Listener : NotificationListenerService() {
    private val seen = HashMap<String, Int>()
    private val ringing = HashSet<String>()

    override fun onListenerConnected() {
        connected = true
        MainActivity.changed()
    }

    override fun onListenerDisconnected() {
        connected = false
        MainActivity.changed()
    }

    override fun onNotificationPosted(item: StatusBarNotification) {
        val store = Store(this)
        if (!store.active || item.packageName == packageName) return
        val kind = item.kind()
        // An answered call is posted again under the same key, no longer ringing.
        if (kind != Kind.INCOMING_CALL) endRing(item.key)
        if (kind == Kind.OTHER || !isNew(item, kind)) return
        val person = item.notification.sender(store.people)
        if (kind == Kind.INCOMING_CALL) {
            ringing += item.key
            Reached.call(this, person)
        } else if (person != null) {
            Reached.message(this, person)
        }
    }

    override fun onNotificationRemoved(item: StatusBarNotification) {
        seen.remove(item.key)
        endRing(item.key)
    }

    // Two apps can show the same call, so the last one to close ends it.
    private fun endRing(key: String) {
        if (ringing.remove(key) && ringing.isEmpty()) Reached.callEnded(this, byPhone = false)
    }

    // Apps post the same notification again to update it. Only new words count.
    private fun isNew(item: StatusBarNotification, kind: Kind): Boolean {
        val words = if (kind == Kind.INCOMING_CALL) 0
        else item.notification.extras.run {
            listOf(getCharSequence(Notification.EXTRA_TITLE), getCharSequence(Notification.EXTRA_TEXT)).joinToString().hashCode()
        }
        return seen.put(item.key, words) != words
    }

    companion object {
        @Volatile
        var connected = false
            private set

        fun component(context: Context) = ComponentName(context, Listener::class.java)
    }
}

/** Hears about phone calls by number, in case the call screen shows no name. */
class CallReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val store = Store(context)
        if (!store.active) return
        Reached.phoneRinging =
            intent.getStringExtra(TelephonyManager.EXTRA_STATE) == TelephonyManager.EXTRA_STATE_RINGING
        if (!Reached.phoneRinging) {
            Reached.callEnded(context, byPhone = true)
            return
        }
        // Android sends this twice, and only one of them has the number.
        @Suppress("DEPRECATION")
        val number = intent.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER) ?: return
        Reached.call(context, whoIs(number, store.people, store.contacts))
    }
}

/** Counts who got through. One call can be noticed twice, so each counts once. */
object Reached {
    private const val SAME_CALL = 60_000L
    private var person: String? = null
    private var counted = false
    private var at = 0L

    @Volatile
    var phoneRinging = false

    @Synchronized
    fun call(context: Context, caller: String?) {
        val now = android.os.SystemClock.elapsedRealtime()
        val same = counted && now - at < SAME_CALL
        // A second notice may put a name to a call that had none.
        if (same && (caller == null || person != null)) return
        val store = Store(context)
        if (same) store.uncountSilenced()
        if (caller == null) store.addSilenced() else store.addCall(caller)
        person = caller
        counted = true
        at = now
        if (caller != null) Alert.call(context)
        MainActivity.changed()
    }

    @Synchronized
    fun callEnded(context: Context, byPhone: Boolean) {
        if (!byPhone && phoneRinging) return
        counted = false
        person = null
        Alert.end(context)
    }

    fun message(context: Context, sender: String) {
        Store(context).addMessage(sender)
        Alert.message(context)
        MainActivity.changed()
    }
}
