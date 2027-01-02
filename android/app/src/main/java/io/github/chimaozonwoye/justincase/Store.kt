package io.github.chimaozonwoye.justincase

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** Everything the phone side remembers. It stays in the app's private storage. */
class Store(context: Context) {
    private val saved = context.getSharedPreferences("phone", Context.MODE_PRIVATE)

    /** Each picked person and the numbers saved for them. */
    var contacts: Map<String, List<String>>
        get() {
            val all = JSONObject(saved.getString("contacts", "{}")!!)
            return all.keys().asSequence().associateWith { all.getJSONArray(it).strings() }
        }
        set(value) = put("contacts", JSONObject(value.mapValues { JSONArray(it.value) }).toString())

    var ruleId: String?
        get() = saved.getString("rule", null)
        set(value) = put("rule", value)

    var active: Boolean
        get() = saved.getBoolean("active", false)
        private set(value) = saved.edit().putBoolean("active", value).apply()

    var activity: String
        get() = saved.getString("activity", "")!!
        private set(value) = put("activity", value)

    val people: List<String> get() = JSONArray(saved.getString("people", "[]")).strings()
    val rang: List<String> get() = JSONArray(saved.getString("rang", "[]")).strings()
    val silenced: Int get() = saved.getInt("silenced", 0)
    val unlocks: Int get() = saved.getInt("unlocks", 0)

    /** The ringer as it was before the session, as mode and volume. */
    var ringer: Pair<Int, Int>?
        get() = if (saved.contains("mode")) saved.getInt("mode", 0) to saved.getInt("volume", 0) else null
        set(value) = saved.edit().run {
            if (value == null) remove("mode").remove("volume")
            else putInt("mode", value.first).putInt("volume", value.second)
            apply()
        }

    fun begin(chosen: List<String>, doing: String) {
        put("people", JSONArray(chosen).toString())
        saved.edit().putInt("silenced", 0).putInt("unlocks", 0).putString("rang", "[]").apply()
        activity = doing
        active = true
    }

    fun end() {
        active = false
    }

    /** Removes the picked people and the last session. */
    fun forget() = listOf("contacts", "people", "rang", "silenced", "unlocks", "activity")
        .fold(saved.edit()) { edit, key -> edit.remove(key) }.apply()

    @Synchronized
    fun addCall(person: String?) {
        if (person == null) saved.edit().putInt("silenced", silenced + 1).apply()
        else put("rang", JSONArray(rang + person).toString())
    }

    fun addUnlock() = saved.edit().putInt("unlocks", unlocks + 1).apply()

    private fun put(key: String, value: String?) = saved.edit().putString(key, value).apply()
}

fun JSONArray.strings(): List<String> = (0 until length()).map(::getString)
