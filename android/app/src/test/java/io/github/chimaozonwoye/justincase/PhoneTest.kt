package io.github.chimaozonwoye.justincase

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Person
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.service.notification.StatusBarNotification
import android.view.ViewGroup
import android.webkit.WebView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [29, 33, 35])
class PhoneTest {
    private val context: Context = RuntimeEnvironment.getApplication()
    private val notifications = context.getSystemService(NotificationManager::class.java)
    private val audio = context.getSystemService(AudioManager::class.java)
    private val store = Store(context)
    private val contacts = mapOf("Mom" to listOf("(212) 555-0142", "+1 646 555 0100"), "Dad" to listOf("2125550199"))

    @Before
    fun allow() = shadowOf(notifications).setNotificationPolicyAccessGranted(true)

    @Test
    fun `recognizes a chosen person however the number is written`() {
        for (number in listOf("2125550142", "+12125550142", "12125550142", "646-555-0100")) {
            assertEquals(number, "Mom", whoIs(number, listOf("Mom"), contacts))
        }
    }

    @Test
    fun `does not recognize anyone else`() {
        assertNull(whoIs("2125550199", listOf("Mom"), contacts))
        assertNull(whoIs("2125550111", listOf("Mom", "Dad"), contacts))
        assertNull(whoIs(null, listOf("Mom"), contacts))
        assertNull(whoIs("2125550142", emptyList(), contacts))
    }

    @Test
    fun `counts calls and unlocks, and starts again at zero`() {
        store.contacts = contacts
        store.begin(listOf("Mom"), "Studying")
        store.addCall("Mom")
        store.addMessage("Mom")
        store.addSilenced()
        store.addSilenced()
        store.addUnlock()
        assertEquals(listOf("Mom"), store.rang)
        assertEquals(listOf("Mom"), store.wrote)
        assertEquals(2, store.silenced)
        assertEquals(1, store.unlocks)
        assertEquals(contacts, Store(context).contacts)
        store.begin(emptyList(), "Work")
        assertEquals(0, store.silenced + store.unlocks + store.rang.size + store.wrote.size)
    }

    @Test
    fun `forgets the picked people`() {
        store.contacts = contacts
        store.forget()
        assertTrue(Store(context).contacts.isEmpty())
    }

    @Test
    fun `keeps one rule and leaves the ringer alone`() {
        audio.ringerMode = AudioManager.RINGER_MODE_VIBRATE
        val quiet = Quiet(context)
        assertNull(quiet.start())
        assertNull(quiet.start())
        assertEquals(1, notifications.automaticZenRules.size)
        assertNotNull(notifications.getAutomaticZenRule(store.ruleId))
        assertNull(quiet.stop())
        assertEquals(AudioManager.RINGER_MODE_VIBRATE, audio.ringerMode)
    }

    @Test
    fun `does nothing without permission`() {
        shadowOf(notifications).setNotificationPolicyAccessGranted(false)
        Quiet(context).start()
        Quiet(context).stop()
        assertNull(store.ruleId)
    }

    private fun message(title: String, text: String = "Hi", change: Notification.Builder.() -> Unit = {}) =
        Notification.Builder(context, "chat").setContentTitle(title).setContentText(text).apply(change).build()

    private fun posted(notification: Notification, app: String = "chat.app") = StatusBarNotification(
        app, app, 1, null, 1000, 1, 0, notification, android.os.Process.myUserHandle(), 0,
    )

    @Test
    fun `finds the sender by the name an app shows`() {
        val chosen = listOf("Ify", "@ada.codes", "Zoé")
        assertEquals("Ify", message("Ify").sender(chosen))
        assertEquals("Ify", message("ify \uD83D\uDC9C (3 messages)").sender(chosen))
        assertEquals("@ada.codes", message("ada.codes").sender(chosen))
        assertEquals("@ada.codes", message("Photos", "ada.codes: Hello").sender(chosen))
        assertEquals("Zoé", message("Zoe").sender(chosen))
        assertNull(message("Ify Fan Club").sender(chosen))
        assertNull(message("Sam", "Did you see Ify?").sender(chosen))
    }

    @Test
    fun `keeps group chats quiet`() {
        for (marked in listOf(true, false)) {
            val style = Notification.MessagingStyle(Person.Builder().setName("Me").build())
                .setConversationTitle("Study group")
                .setGroupConversation(marked)
                .addMessage("Hi", 1, Person.Builder().setName("Ify").build())
            assertNull(message("Study group") { setStyle(style) }.sender(listOf("Ify")))
        }
    }

    @Test
    fun `tells a ringing call from a message and from other notices`() {
        val screen = PendingIntent.getActivity(context, 0, Intent(), PendingIntent.FLAG_IMMUTABLE)
        val call = message("Ify") { setCategory(Notification.CATEGORY_CALL) }
        val ringing = message("Ify") { setCategory(Notification.CATEGORY_CALL).setFullScreenIntent(screen, true) }
        assertEquals(Kind.INCOMING_CALL, posted(ringing).kind())
        assertEquals(Kind.OTHER, posted(call).kind())
        assertEquals(Kind.OTHER, posted(message("Ify") { setCategory("missed_call") }).kind())
        assertEquals(Kind.OTHER, posted(message("Ify") { setOngoing(true) }).kind())
        assertEquals(Kind.MESSAGE, posted(message("Ify")).kind())
    }

    @Test
    fun `counts each message once, and only during a session`() {
        val listener = Robolectric.buildService(Listener::class.java).create().get()
        listener.onNotificationPosted(posted(message("Ify")))
        assertTrue(store.wrote.isEmpty())
        store.begin(listOf("Ify"), "Studying")
        listener.onNotificationPosted(posted(message("Ify")))
        listener.onNotificationPosted(posted(message("Ify")))
        listener.onNotificationPosted(posted(message("Sam"), "other.app"))
        assertEquals(listOf("Ify"), store.wrote)
        listener.onNotificationPosted(posted(message("Ify", "Are you there?")))
        assertEquals(listOf("Ify", "Ify"), store.wrote)
    }

    @Test
    fun `counts one call once when two notices arrive, and borrows the alarm volume`() {
        audio.setStreamVolume(AudioManager.STREAM_ALARM, 2, 0)
        store.begin(listOf("Ify"), "Studying")
        Reached.call(context, null)
        Reached.call(context, "Ify")
        Reached.call(context, "Ify")
        idle()
        assertEquals(listOf("Ify"), store.rang)
        assertEquals(0, store.silenced)
        assertTrue(Alert.ringing)
        assertEquals(audio.getStreamMaxVolume(AudioManager.STREAM_ALARM), audio.getStreamVolume(AudioManager.STREAM_ALARM))
        Reached.callEnded(context, byPhone = true)
        idle()
        assertFalse(Alert.ringing)
        assertEquals(2, audio.getStreamVolume(AudioManager.STREAM_ALARM))
        Reached.call(context, null)
        Reached.callEnded(context, byPhone = true)
        assertEquals(1, store.silenced)
    }

    private fun idle() = shadowOf(android.os.Looper.getMainLooper()).idle()

    @Test
    fun `counts an unlock only while a session runs`() {
        store.begin(listOf("Mom"), "Studying")
        val service = Robolectric.buildService(SessionService::class.java).create().startCommand(0, 1)
        context.sendBroadcast(Intent(Intent.ACTION_USER_PRESENT))
        shadowOf(android.os.Looper.getMainLooper()).idle()
        assertEquals(1, store.unlocks)
        service.destroy()
        context.sendBroadcast(Intent(Intent.ACTION_USER_PRESENT))
        shadowOf(android.os.Looper.getMainLooper()).idle()
        assertEquals(1, store.unlocks)
    }

    @Test
    fun `opens without crashing and serves the app's own screens`() {
        val activity = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        assertFalse(activity.isFinishing)
        assertTrue(context.assets.list("web")!!.contains("index.html"))
    }

    @Test
    fun `starting and stopping never make the page wait for the phone`() {
        val activity = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        val web = (activity.findViewById<ViewGroup>(android.R.id.content).getChildAt(0) as ViewGroup).getChildAt(0) as WebView
        val bridge = shadowOf(web).getJavascriptInterface("JustInCase")
        fun call(name: String, vararg values: String) = Thread {
            bridge.javaClass.getMethod(name, *Array(values.size) { String::class.java })
                .apply { isAccessible = true }.invoke(bridge, *values)
        }.apply { start() }.join()
        call("start", "[\"Ify\"]", "Studying")
        assertTrue(store.active)
        repeat(100) { if (notifications.automaticZenRules.isEmpty()) Thread.sleep(20) }
        assertEquals(1, notifications.automaticZenRules.size)
        call("stop")
        assertFalse(store.active)
    }
}
