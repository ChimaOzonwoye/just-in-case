package io.github.chimaozonwoye.justincase

import android.telecom.Call
import android.telecom.CallScreeningService
import android.telephony.PhoneNumberUtils

/**
 * Android asks this before a call rings. Calls are only ever silenced, never
 * declined, so they still show on screen and in the call log.
 */
class CallFilter : CallScreeningService() {
    override fun onScreenCall(call: Call.Details) {
        val store = Store(this)
        val silence = call.callDirection == Call.Details.DIRECTION_INCOMING && store.active && run {
            val person = whoIs(call.handle?.schemeSpecificPart, store.people, store.contacts)
            store.addCall(person)
            person == null
        }
        respondToCall(call, CallResponse.Builder().setSilenceCall(silence).build())
        MainActivity.changed()
    }
}

// The comparison is loose on purpose. Numbers are saved with and without a
// country code, and ringing once too often is better than missing someone.
@Suppress("DEPRECATION")
fun whoIs(number: String?, chosen: List<String>, contacts: Map<String, List<String>>): String? =
    if (number.isNullOrEmpty()) null
    else chosen.find { name -> contacts[name].orEmpty().any { PhoneNumberUtils.compare(it, number) } }
