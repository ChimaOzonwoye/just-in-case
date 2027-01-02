package io.github.chimaozonwoye.justincase

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.AudioManager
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
        store.addCall(null)
        store.addCall(null)
        store.addUnlock()
        assertEquals(listOf("Mom"), store.rang)
        assertEquals(2, store.silenced)
        assertEquals(1, store.unlocks)
        assertEquals(contacts, Store(context).contacts)
        store.begin(emptyList(), "Work")
        assertEquals(0, store.silenced + store.unlocks + store.rang.size)
    }

    @Test
    fun `forgets the picked people`() {
        store.contacts = contacts
        store.forget()
        assertTrue(Store(context).contacts.isEmpty())
    }

    @Test
    fun `turns the ringer up, keeps one rule, and puts the phone back`() {
        audio.setStreamVolume(AudioManager.STREAM_RING, 2, 0)
        audio.ringerMode = AudioManager.RINGER_MODE_VIBRATE
        val quiet = Quiet(context)
        quiet.start(true)
        quiet.start(true)
        assertEquals(AudioManager.RINGER_MODE_NORMAL, audio.ringerMode)
        assertEquals(audio.getStreamMaxVolume(AudioManager.STREAM_RING), audio.getStreamVolume(AudioManager.STREAM_RING))
        assertEquals(1, notifications.automaticZenRules.size)
        assertNotNull(notifications.getAutomaticZenRule(store.ruleId))
        quiet.stop()
        assertEquals(AudioManager.RINGER_MODE_VIBRATE, audio.ringerMode)
        assertEquals(2, audio.getStreamVolume(AudioManager.STREAM_RING))
    }

    @Test
    fun `leaves the ringer alone when no one can ring`() {
        audio.ringerMode = AudioManager.RINGER_MODE_VIBRATE
        Quiet(context).start(false)
        assertEquals(AudioManager.RINGER_MODE_VIBRATE, audio.ringerMode)
    }

    @Test
    fun `does nothing without permission`() {
        shadowOf(notifications).setNotificationPolicyAccessGranted(false)
        Quiet(context).start(true)
        Quiet(context).stop()
        assertNull(store.ruleId)
    }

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
}
