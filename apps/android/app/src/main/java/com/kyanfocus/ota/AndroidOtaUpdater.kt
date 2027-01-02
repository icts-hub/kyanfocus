package com.kyanfocus.ota

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.kyanfocus.BuildConfig
import com.kyanfocus.domain.OtaManifest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest
import java.util.concurrent.TimeUnit

sealed class OtaCheckResult {
    data class UpdateAvailable(val manifest: OtaManifest) : OtaCheckResult()
    data class UpToDate(val currentVersionName: String) : OtaCheckResult()
    data class Error(val message: String) : OtaCheckResult()
}

sealed class OtaInstallResult {
    data object ReadyToInstall : OtaInstallResult()
    data object NeedsInstallPermission : OtaInstallResult()
    data class Failed(val reason: String) : OtaInstallResult()
}

/**
 * Strictly ¥0 cost Android Native APK OTA Updater (Module G):
 * 1. Fetches `android-latest.json` from GitHub Releases (with optional weak-network mirror prefix).
 * 2. Compares remote `versionCode` against `BuildConfig.VERSION_CODE`.
 * 3. Streams APK download with progress callback.
 * 4. Verifies strict SHA-256 checksum before invoking system package installer via FileProvider.
 */
object AndroidOtaUpdater {

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    fun applyMirrorPrefix(rawUrl: String, mirrorPrefix: String): String {
        val clean = mirrorPrefix.trim()
        if (clean.isBlank()) return rawUrl
        val prefix = if (clean.endsWith("/")) clean else "$clean/"
        return "$prefix$rawUrl"
    }

    private val fallbackMirrors = listOf(
        "https://wget.la/",
        "https://gh-proxy.org/",
        "https://ghproxy.net/"
    )

    private fun buildCandidateUrls(rawUrl: String, mirrorPrefix: String): List<String> {
        val list = mutableListOf<String>()
        val clean = mirrorPrefix.trim()
        if (clean.isNotBlank()) {
            list.add(applyMirrorPrefix(rawUrl, clean))
        }
        list.add(rawUrl)
        fallbackMirrors.forEach { m ->
            val u = applyMirrorPrefix(rawUrl, m)
            if (!list.contains(u)) list.add(u)
        }
        return list
    }

    suspend fun checkForUpdate(mirrorPrefix: String): OtaCheckResult = withContext(Dispatchers.IO) {
        val candidates = buildCandidateUrls(BuildConfig.ANDROID_OTA_MANIFEST_URL, mirrorPrefix)
        var lastError = "网络连接异常"
        for (manifestUrl in candidates) {
            val attempt = runCatching {
                val req = Request.Builder().url(manifestUrl).build()
                client.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        error("HTTP ${resp.code}")
                    }
                    val body = resp.body?.string().orEmpty()
                    val json = JSONObject(body)
                    OtaManifest(
                        versionCode = json.getInt("versionCode"),
                        versionName = json.getString("versionName"),
                        tag = json.optString("tag", "v${json.getString("versionName")}"),
                        publishedAt = json.optString("publishedAt", ""),
                        changelog = json.optString("changelog", "包含性能优化与功能更新"),
                        apkUrl = json.getString("apkUrl"),
                        sha256 = json.getString("sha256").trim().lowercase()
                    )
                }
            }
            if (attempt.isSuccess) {
                val manifest = attempt.getOrThrow()
                return@withContext if (manifest.versionCode > BuildConfig.VERSION_CODE) {
                    OtaCheckResult.UpdateAvailable(manifest)
                } else {
                    OtaCheckResult.UpToDate(BuildConfig.VERSION_NAME)
                }
            } else {
                lastError = attempt.exceptionOrNull()?.message ?: lastError
            }
        }
        OtaCheckResult.Error("拉取更新清单失败（$lastError）")
    }

    suspend fun downloadVerifyAndInstall(
        context: Context,
        manifest: OtaManifest,
        mirrorPrefix: String,
        onProgress: (percent: Int, statusText: String) -> Unit
    ): OtaInstallResult = withContext(Dispatchers.IO) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !context.packageManager.canRequestPackageInstalls()
        ) {
            withContext(Dispatchers.Main) {
                val permIntent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${context.packageName}")
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                runCatching { context.startActivity(permIntent) }
            }
            return@withContext OtaInstallResult.NeedsInstallPermission
        }

        val candidates = buildCandidateUrls(manifest.apkUrl, mirrorPrefix)
        val outDir = File(context.cacheDir, "updates").apply { mkdirs() }
        val apkFile = File(outDir, "kyanfocus-${manifest.tag}.apk")

        var lastFail = "下载失败"
        var verifiedOk = false

        for ((idx, downloadUrl) in candidates.withIndex()) {
            try {
                apkFile.delete()
                onProgress(5, if (idx == 0) "正在下载安装包…" else "切换镜像通道重试下载…")
                val req = Request.Builder().url(downloadUrl).build()
                client.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        error("HTTP ${resp.code}")
                    }
                    val body = resp.body ?: error("空响应体")
                    val totalBytes = body.contentLength()
                    val digest = MessageDigest.getInstance("SHA-256")
                    var downloaded = 0L

                    body.byteStream().use { input ->
                        FileOutputStream(apkFile).use { output ->
                            val buffer = ByteArray(16 * 1024)
                            while (true) {
                                val read = input.read(buffer)
                                if (read <= 0) break
                                output.write(buffer, 0, read)
                                digest.update(buffer, 0, read)
                                downloaded += read
                                if (totalBytes > 0) {
                                    val pct = ((downloaded * 90) / totalBytes).toInt().coerceIn(5, 95)
                                    onProgress(pct, "正在下载新版 APK… $pct%")
                                }
                            }
                        }
                    }

                    onProgress(97, "正在校验 SHA-256…")
                    val computedSha = digest.digest().joinToString("") { "%02x".format(it) }
                    if (manifest.sha256.isNotBlank() && computedSha != manifest.sha256.lowercase()) {
                        apkFile.delete()
                        error("SHA-256 校验不匹配")
                    }
                    verifiedOk = true
                }
                if (verifiedOk) break
            } catch (e: Exception) {
                apkFile.delete()
                lastFail = e.message ?: "网络异常"
            }
        }

        if (!verifiedOk) {
            return@withContext OtaInstallResult.Failed("更新失败：$lastFail")
        }

        try {
            onProgress(100, "校验通过，唤起系统安装器…")
            val apkUri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                apkFile
            )
            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(apkUri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            withContext(Dispatchers.Main) {
                context.startActivity(installIntent)
            }
            OtaInstallResult.ReadyToInstall
        } catch (e: Exception) {
            OtaInstallResult.Failed("拉起安装器失败：${e.message ?: "未知错误"}")
        }
    }
}
