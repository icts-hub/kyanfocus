package com.kyanfocus

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.kyanfocus.ui.KyanFocusApp

class MainActivity : ComponentActivity() {

    private var sharedImageUri by mutableStateOf<Uri?>(null)
    private var sharedText by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        extractSharedContent(intent)

        val app = application as KyanFocusApplication
        setContent {
            KyanFocusApp(
                repository = app.repository,
                gitHubSyncClient = app.gitHubSyncClient,
                realtimeClient = app.realtimeClient,
                incomingSharedImageUri = sharedImageUri,
                onConsumedSharedImage = { sharedImageUri = null },
                incomingSharedText = sharedText,
                onConsumedSharedText = { sharedText = null }
            )
        }
    }

    override fun onResume() {
        super.onResume()
        (application as? KyanFocusApplication)?.onAppForegrounded()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        extractSharedContent(intent)
    }

    private fun extractSharedContent(intent: Intent?) {
        if (intent?.action != Intent.ACTION_SEND) return
        val type = intent.type ?: return
        if (type.startsWith("image/")) {
            sharedImageUri = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(Intent.EXTRA_STREAM)
            }
        } else if (type == "text/plain") {
            sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)?.trim()?.takeIf { it.isNotBlank() }
        }
    }
}
