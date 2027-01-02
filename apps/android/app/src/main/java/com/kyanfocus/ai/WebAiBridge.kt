package com.kyanfocus.ai

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import com.kyanfocus.domain.AiScenarioPreset
import java.io.File

enum class SharedTextKind {
    ENGLISH_WORD,
    ENGLISH_SENTENCE,
    GENERAL_NOTE
}

data class SharedTextAnalysis(
    val kind: SharedTextKind,
    val primaryWord: String = "",
    val extractedMeaning: String = "",
    val cleanText: String
)

/**
 * Strictly ¥0 ongoing cost Mobile Web Flagship AI & System Share Bridge (Module F):
 * - Captures problem photo via Camera or Android System Share (`ACTION_SEND`) with durable local persistence.
 * - Classifies shared text from 欧路词典 / 微信读书 / WPS / 浏览器 into English word, long sentence, or study note.
 * - Copies prompt (+ shared text when present) cleanly into clipboard and launches user's chosen Web AI.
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

    /**
     * Copy an incoming `ACTION_SEND` `content://` image URI into persistent app storage
     * (`filesDir/mistakes/`) so temporary grant revocation never breaks MistakeCard photos.
     */
    fun persistIncomingImage(context: Context, sourceUri: Uri): Uri {
        return runCatching {
            val dir = File(context.filesDir, "mistakes").apply { mkdirs() }
            val dest = File(dir, "share_${System.currentTimeMillis()}.jpg")
            context.contentResolver.openInputStream(sourceUri)?.use { input ->
                dest.outputStream().use { output ->
                    input.copyTo(output)
                }
            }
            if (dest.exists() && dest.length() > 0L) {
                FileProvider.getUriForFile(
                    context,
                    "${context.packageName}.fileprovider",
                    dest
                )
            } else {
                sourceUri
            }
        }.getOrDefault(sourceUri)
    }

    fun analyzeSharedText(rawText: String): SharedTextAnalysis {
        val clean = rawText.trim()
        if (clean.isEmpty()) return SharedTextAnalysis(SharedTextKind.GENERAL_NOTE, cleanText = "")

        // Pattern 1: Dictionary share like "yield - v. 产出；屈服" or "by design: 故意"
        val dictMatch = Regex("^([A-Za-z][A-Za-z\\-'\\s]{1,34})\\s*[-—:：|·\\n]\\s*(.+)$", RegexOption.DOT_MATCHES_ALL)
            .find(clean)
        if (dictMatch != null) {
            val head = dictMatch.groupValues[1].trim()
            val tail = dictMatch.groupValues[2].trim().take(120)
            val headWords = head.split(Regex("\\s+")).filter { it.isNotBlank() }
            if (headWords.size in 1..3 && tail.isNotBlank()) {
                return SharedTextAnalysis(
                    kind = SharedTextKind.ENGLISH_WORD,
                    primaryWord = head,
                    extractedMeaning = tail,
                    cleanText = clean
                )
            }
        }

        val latinCount = clean.count { it in 'a'..'z' || it in 'A'..'Z' }
        val nonWsCount = clean.count { !it.isWhitespace() }.coerceAtLeast(1)
        val latinRatio = latinCount.toFloat() / nonWsCount.toFloat()
        val engTokens = Regex("[A-Za-z][A-Za-z\\-']*").findAll(clean).map { it.value }.toList()

        // Pattern 2: Single English word or short phrase (1-3 tokens, almost all Latin)
        if (engTokens.size in 1..3 && latinRatio >= 0.72f && clean.length <= 42) {
            return SharedTextAnalysis(
                kind = SharedTextKind.ENGLISH_WORD,
                primaryWord = clean.trim(',', '.', ';', '!', '?', '"', '\''),
                extractedMeaning = "",
                cleanText = clean
            )
        }

        // Pattern 3: English long sentence or paragraph (微信读书 / 真题 PDF / 浏览器)
        if (engTokens.size >= 4 && latinRatio >= 0.42f) {
            return SharedTextAnalysis(
                kind = SharedTextKind.ENGLISH_SENTENCE,
                primaryWord = engTokens.firstOrNull { it.length >= 6 } ?: engTokens.first(),
                cleanText = clean
            )
        }

        return SharedTextAnalysis(SharedTextKind.GENERAL_NOTE, cleanText = clean)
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
        copyPromptToClipboard(context, scenario)
        openWebAiUrl(context, webAiUrl, imageUri)
    }

    fun launchWebAiWithTextPrompt(
        context: Context,
        webAiUrl: String,
        scenario: AiScenarioPreset,
        sharedText: String,
        customInstruction: String? = null
    ) {
        val instruction = customInstruction ?: scenario.prompt
        val combined = "$instruction\n\n【待分析内容】\n${sharedText.trim()}"
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText(scenario.shortLabel, combined))
        openWebAiUrl(context, webAiUrl, null)
    }

    private fun openWebAiUrl(context: Context, webAiUrl: String, imageUri: Uri?) {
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
