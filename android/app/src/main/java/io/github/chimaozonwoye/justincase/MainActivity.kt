package io.github.chimaozonwoye.justincase

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.role.RoleManager
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.lang.ref.WeakReference

/** Shows the same screens as the web app, and gives them control of the phone. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var store: Store
    private lateinit var quiet: Quiet
    private lateinit var strip: View
    private var saving = ""

    // Android applies the rule a moment after it is asked to.
    @Volatile
    private var settledAt = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        store = Store(this)
        quiet = Quiet(this)
        open = WeakReference(this)
        web = WebView(this).apply {
            setBackgroundColor(Color.TRANSPARENT)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.textZoom = (resources.configuration.fontScale * 100).toInt()
            webViewClient = Pages()
            addJavascriptInterface(Bridge(), "JustInCase")
        }
        setContentView(FrameLayout(this).apply {
            addView(web)
            strip = View(context)
            addView(strip, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, 0, Gravity.BOTTOM))
            setOnApplyWindowInsetsListener { _, insets -> fit(insets) }
        })
        web.loadUrl(HOME)
        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(0) { back() }
        }
    }

    @Deprecated("Used before Android 13")
    @Suppress("DEPRECATION", "GestureBackNavigation")
    override fun onBackPressed() = back()

    // An open panel closes first, then the page goes back, then the app closes.
    private fun back() = web.evaluateJavascript(
        "(() => { const open = document.querySelector('dialog[open]'); open?.close(); return !!open })()",
    ) { closed ->
        val busy = store.active && store.activity != TEST
        if (closed != "true") if (web.canGoBack() && !busy) web.goBack() else moveTaskToBack(true)
    }

    override fun onResume() {
        super.onResume()
        changed()
    }

    // Keeps the screens clear of the status bar, the navigation bar, and the keyboard.
    private fun fit(insets: WindowInsets): WindowInsets {
        if (Build.VERSION.SDK_INT >= 30) {
            val edge = insets.getInsets(
                WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime(),
            )
            (web.layoutParams as FrameLayout.LayoutParams).setMargins(edge.left, edge.top, edge.right, edge.bottom)
            strip.layoutParams.height = edge.bottom
            web.requestLayout()
            strip.requestLayout()
            return WindowInsets.CONSUMED
        }
        return insets
    }

    private fun granted(permission: String) = checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED

    private val screensCalls: Boolean
        get() = getSystemService(RoleManager::class.java).isRoleHeld(RoleManager.ROLE_CALL_SCREENING)

    override fun onRequestPermissionsResult(code: Int, permissions: Array<String>, results: IntArray) {
        // Android stops showing the question after it is refused twice.
        val contacts = permissions.indexOf(Manifest.permission.READ_CONTACTS)
        if (contacts >= 0 && results[contacts] != PackageManager.PERMISSION_GRANTED &&
            !shouldShowRequestPermissionRationale(Manifest.permission.READ_CONTACTS)
        ) {
            startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
        } else if (code == PICK && granted(Manifest.permission.READ_CONTACTS)) {
            pickContact()
        }
        changed()
    }

    private fun askForContacts(code: Int) {
        val wanted = mutableListOf(Manifest.permission.READ_CONTACTS)
        if (Build.VERSION.SDK_INT >= 33) wanted += Manifest.permission.POST_NOTIFICATIONS
        requestPermissions(wanted.toTypedArray(), code)
    }

    @Suppress("DEPRECATION")
    private fun pickContact() = startActivityForResult(Intent(Intent.ACTION_PICK, Phone.CONTENT_URI), PICK)

    @Deprecated("The replacement needs a library this app does not use")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        val uri = data?.data
        if (result == RESULT_OK && uri != null) {
            if (code == PICK) addContact(uri)
            if (code == SAVE) contentResolver.openOutputStream(uri)?.use { it.write(saving.toByteArray()) }
        }
        changed()
    }

    // Keeps every number a person has, since they may call from any of them.
    private fun addContact(picked: Uri) {
        val (id, name) = contentResolver.query(picked, arrayOf(Phone.CONTACT_ID, Phone.DISPLAY_NAME), null, null, null)
            ?.use { if (it.moveToFirst()) it.getString(0) to it.getString(1) else null } ?: return
        val numbers = contentResolver.query(
            Phone.CONTENT_URI, arrayOf(Phone.NUMBER), "${Phone.CONTACT_ID} = ?", arrayOf(id), null,
        )?.use { rows -> generateSequence { if (rows.moveToNext()) rows.getString(0) else null }.toList() }.orEmpty()
        if (name != null && numbers.isNotEmpty()) {
            store.contacts += name to (store.contacts[name].orEmpty() + numbers).distinct()
        }
    }

    /** What the page can ask for. Android calls these away from the main thread. */
    private inner class Bridge {
        @JavascriptInterface
        fun status(): String {
            val running = store.active && quiet.allowed && (quiet.on || SystemClock.elapsedRealtime() < settledAt)
            val contacts = store.contacts
            return JSONObject()
                .put("dnd", quiet.allowed)
                .put("contacts", granted(Manifest.permission.READ_CONTACTS))
                .put("calls", screensCalls)
                .put("people", JSONArray(contacts.keys.toList()))
                .put("active", store.active)
                .put("quiet", running)
                .put(
                    "blocked",
                    JSONArray(
                        if (running) store.people.filter { name -> contacts[name].orEmpty().none(quiet::lets) }
                        else emptyList<String>(),
                    ),
                )
                .toString()
        }

        @JavascriptInterface
        fun report(): String = JSONObject()
            .put("rang", JSONArray(store.rang))
            .put("silenced", store.silenced)
            .put("unlocks", store.unlocks)
            .toString()

        @JavascriptInterface
        fun allow(what: String) = runOnUiThread {
            when (what) {
                "contacts" -> askForContacts(ALLOW)
                "calls" -> @Suppress("DEPRECATION") startActivityForResult(
                    getSystemService(RoleManager::class.java)
                        .createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING),
                    ALLOW,
                )
                "dnd" -> startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            }
        }

        @JavascriptInterface
        fun pick() = runOnUiThread {
            if (granted(Manifest.permission.READ_CONTACTS)) pickContact() else askForContacts(PICK)
        }

        @JavascriptInterface
        fun start(people: String, activity: String) {
            val chosen = JSONArray(people).strings()
            store.begin(chosen, activity)
            quiet.start(chosen.isNotEmpty())
            SessionService.start(this@MainActivity)
            settledAt = SystemClock.elapsedRealtime() + SETTLE
            web.postDelayed(::changed, SETTLE + 100)
        }

        @JavascriptInterface
        fun stop() {
            store.end()
            quiet.stop()
            SessionService.stop(this@MainActivity)
            changed()
        }

        @JavascriptInterface
        fun forget() {
            store.forget()
            changed()
        }

        /** Colors the strips behind the status and navigation bars to match the page. */
        @JavascriptInterface
        fun tint(top: String, end: String) = runOnUiThread {
            (web.parent as View).setBackgroundColor(Color.parseColor(top))
            strip.setBackgroundColor(Color.parseColor(end))
        }

        @JavascriptInterface
        fun save(text: String) = runOnUiThread {
            saving = text
            @Suppress("DEPRECATION")
            startActivityForResult(
                Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json")
                    .putExtra(Intent.EXTRA_TITLE, "just-in-case.json"),
                SAVE,
            )
        }
    }

    /** Serves the screens from inside the app. It has no internet permission. */
    private inner class Pages : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val path = request.url.path.orEmpty().trim('/').ifEmpty { "index.html" }
            return try {
                check(request.url.host == HOST)
                WebResourceResponse(TYPES[path.substringAfterLast('.')] ?: "text/plain", "utf-8", assets.open("web/$path"))
            } catch (_: IOException) {
                missing()
            } catch (_: IllegalStateException) {
                missing()
            }
        }

        private fun missing() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), null)

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.host == HOST) return false
            startActivity(Intent(Intent.ACTION_VIEW, request.url))
            return true
        }
    }

    companion object {
        private const val HOST = "justincase.localhost"
        private const val HOME = "https://$HOST/"
        private const val ALLOW = 1
        private const val PICK = 2
        private const val SAVE = 3
        private const val SETTLE = 1500L
        private const val TEST = "Test"
        private val TYPES = mapOf(
            "html" to "text/html",
            "js" to "text/javascript",
            "css" to "text/css",
            "svg" to "image/svg+xml",
            "png" to "image/png",
            "woff2" to "font/woff2",
            "webmanifest" to "application/manifest+json",
        )
        private var open = WeakReference<MainActivity>(null)

        /** Tells the page to look again after something changed on the phone. */
        fun changed() {
            open.get()?.run {
                runOnUiThread { web.evaluateJavascript("dispatchEvent(new Event('phone'))", null) }
            }
        }
    }
}
