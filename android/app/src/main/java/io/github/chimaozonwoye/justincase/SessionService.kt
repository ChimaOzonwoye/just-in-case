package io.github.chimaozonwoye.justincase

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.telephony.TelephonyManager

/** Runs during a session to count unlocks and notice calls, and shows that the phone is quiet. */
class SessionService : Service() {
    private val unlocked = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = Store(context).addUnlock()
    }

    private val calls = CallReceiver()

    override fun onCreate() {
        registerReceiver(unlocked, IntentFilter(Intent.ACTION_USER_PRESENT))
        registerReceiver(calls, IntentFilter(TelephonyManager.ACTION_PHONE_STATE_CHANGED))
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForeground(1, notification())
        if (!Store(this).active) stopSelf()
        return START_STICKY
    }

    override fun onDestroy() {
        unregisterReceiver(unlocked)
        unregisterReceiver(calls)
    }

    override fun onBind(intent: Intent) = null

    private fun notification(): Notification {
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL, getString(R.string.channel), NotificationManager.IMPORTANCE_LOW),
        )
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_quiet)
            .setContentTitle(getString(R.string.quiet_title, Store(this).activity))
            .setContentText(getString(R.string.quiet_text))
            .setContentIntent(open)
            .setOngoing(true)
            .build()
    }

    companion object {
        private const val CHANNEL = "session"

        fun start(context: Context) {
            context.startForegroundService(Intent(context, SessionService::class.java))
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, SessionService::class.java))
        }
    }
}

/** A restart ends the service but not the session, so this picks it up again. */
class RestartReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val store = Store(context)
        if (intent.action != Intent.ACTION_BOOT_COMPLETED || !store.active) return
        Quiet(context).start()
        attempt("service") { SessionService.start(context) }
    }
}
