package com.kyanfocus

import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.kyanfocus.ai.WebAiBridge
import com.kyanfocus.domain.IncomingSharePayload
import com.kyanfocus.supervision.StudyAppTracker
import com.kyanfocus.ui.KyanFocusApp

class MainActivity : ComponentActivity() {

    private var incomingShare by mutableStateOf<IncomingSharePayload?>(null)
    private var isMultiWindow by mutableStateOf(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        isMultiWindow = isInMultiWindowMode
        extractSharedContent(intent)

        val app = application as KyanFocusApplication
        setContent {
            KyanFocusApp(
                repository = app.repository,
                gitHubSyncClient = app.gitHubSyncClient,
                realtimeClient = app.realtimeClient,
                incomingShare = incomingShare,
                onConsumedIncomingShare = { incomingShare = null },
                isMultiWindowMode = isMultiWindow
            )
        }
    }

    override fun onResume() {
        super.onResume()
        isMultiWindow = isInMultiWindowMode
        (application as? KyanFocusApplication)?.onAppForegrounded()
    }

    override fun onMultiWindowModeChanged(isInMultiWindowMode: Boolean, newConfig: Configuration) {
        super.onMultiWindowModeChanged(isInMultiWindowMode, newConfig)
        isMultiWindow = isInMultiWindowMode
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        extractSharedContent(intent)
    }

    private fun extractSharedContent(intent: Intent?) {
        if (intent == null) return
        val referrerPkg = runCatching { referrer?.host }.getOrNull() ?: callingPackage
        val sourceLabel = StudyAppTracker.displayNameForPackage(referrerPkg)

        when (intent.action) {
            Intent.ACTION_PROCESS_TEXT -> {
                val selected = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)
                    ?.toString()
                    ?.trim()
                if (!selected.isNullOrBlank()) {
                    incomingShare = IncomingSharePayload(
                        text = selected,
                        sourceAppLabel = sourceLabel ?: "划词",
                        fromProcessText = true
                    )
                }
            }
            Intent.ACTION_SEND -> {
                val type = intent.type ?: return
                val subject = intent.getStringExtra(Intent.EXTRA_SUBJECT)?.trim()?.takeIf { it.isNotBlank() }
                val text = intent.getStringExtra(Intent.EXTRA_TEXT)?.trim()?.takeIf { it.isNotBlank() }
                if (type.startsWith("image/")) {
                    val rawUri = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                    } else {
                        @Suppress("DEPRECATION")
                        intent.getParcelableExtra(Intent.EXTRA_STREAM)
                    }
                    if (rawUri != null) {
                        val persistedUri = WebAiBridge.persistIncomingImage(this, rawUri)
                        incomingShare = IncomingSharePayload(
                            text = text,
                            subjectTitle = subject,
                            imageUri = persistedUri,
                            sourceAppLabel = sourceLabel ?: "系统分享",
                            fromProcessText = false
                        )
                    }
                } else if (type.startsWith("text/")) {
                    if (text != null || subject != null) {
                        incomingShare = IncomingSharePayload(
                            text = text ?: subject,
                            subjectTitle = subject,
                            sourceAppLabel = sourceLabel ?: "系统分享",
                            fromProcessText = false
                        )
                    }
                }
            }
        }
    }
}
