package com.kyanfocus.ai

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import com.kyanfocus.domain.AiScenarioPreset
import java.io.File

/**
 * Strictly ¥0 ongoing cost Mobile Web Flagship AI Bridge (Module F):
 * - Captures problem photo via Camera or Android System Share (`ACTION_SEND`).
 * - Copies prompt / photo URI cleanly into system clipboard and launches user's chosen Web AI
 *   (Gemini / ChatGPT / DeepSeek / Claude) with zero paid API keys.
 */
object WebAiBridge {

    fun createCameraPhotoUri(context: Context): Uri {
        val dir = File(context.cacheDir, "problems").apply { mkdirs() }
        val file = File(dir, "kyan_problem_${System.currentTimeMillis()}.jpg")
        return FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )
    }

    fun copyPromptToClipboard(context: Context, scenario: AiScenarioPreset) {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText(scenario.shortLabel, scenario.prompt))
    }

    fun copyImageUriToClipboard(context: Context, imageUri: Uri) {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val clip = ClipData.newUri(context.contentResolver, "KyanFocus 题目图片", imageUri)
        clipboard.setPrimaryClip(clip)
    }

    fun launchWebAiWithBridge(
        context: Context,
        webAiUrl: String,
        scenario: AiScenarioPreset,
        imageUri: Uri?
    ) {
        // Step 1: Write preset Socratic / 841 / English prompt to clipboard (or photo URI if user prefers paste)
        copyPromptToClipboard(context, scenario)

        val safeUrl = webAiUrl.trim().takeIf {
            it.startsWith("https://") || it.startsWith("http://")
        } ?: "https://gemini.google.com/app"

        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(safeUrl)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            if (imageUri != null) {
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
        }
        runCatching { context.startActivity(intent) }
    }

    fun sharePhotoDirectlyToApp(context: Context, imageUri: Uri, scenario: AiScenarioPreset) {
        copyPromptToClipboard(context, scenario)
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = "image/*"
            putExtra(Intent.EXTRA_STREAM, imageUri)
            putExtra(Intent.EXTRA_TEXT, scenario.prompt)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        val chooser = Intent.createChooser(shareIntent, "发送题目图至旗舰 AI / 浏览器").apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(chooser) }
    }
}
