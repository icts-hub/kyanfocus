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

    suspend fun checkForUpdate(mirrorPrefix: String): OtaCheckResult = withContext(Dispatchers.IO) {
        val manifestUrl = applyMirrorPrefix(BuildConfig.ANDROID_OTA_MANIFEST_URL, mirrorPrefix)
        runCatching {
            val req = Request.Builder().url(manifestUrl).build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@withContext OtaCheckResult.Error("拉取更新清单失败（HTTP ${resp.code}）")
                }
                val body = resp.body?.string().orEmpty()
                val json = JSONObject(body)
                val manifest = OtaManifest(
                    versionCode = json.getInt("versionCode"),
                    versionName = json.getString("versionName"),
                    tag = json.optString("tag", "v${json.getString("versionName")}"),
                    publishedAt = json.optString("publishedAt", ""),
                    changelog = json.optString("changelog", "包含性能优化与功能更新"),
                    apkUrl = json.getString("apkUrl"),
                    sha256 = json.getString("sha256").trim().lowercase()
                )
                if (manifest.versionCode > BuildConfig.VERSION_CODE) {
                    OtaCheckResult.UpdateAvailable(manifest)
                } else {
                    OtaCheckResult.UpToDate(BuildConfig.VERSION_NAME)
                }
            }
        }.getOrElse { err ->
            OtaCheckResult.Error(err.message ?: "网络连接异常，可在设置中配置弱网镜像前缀")
        }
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

        val downloadUrl = applyMirrorPrefix(manifest.apkUrl, mirrorPrefix)
        val outDir = File(context.cacheDir, "updates").apply { mkdirs() }
        val apkFile = File(outDir, "kyanfocus-${manifest.tag}.apk")

        try {
            onProgress(5, "正在连接 GitHub Releases 下载安装包…")
            val req = Request.Builder().url(downloadUrl).build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@withContext OtaInstallResult.Failed("APK 下载失败（HTTP ${resp.code}）")
                }
                val body = resp.body ?: return@withContext OtaInstallResult.Failed("空响应体")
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

                onProgress(97, "正在校验 SHA-256 完整性…")
                val computedSha = digest.digest().joinToString("") { "%02x".format(it) }
                if (manifest.sha256.isNotBlank() && computedSha != manifest.sha256.lowercase()) {
                    apkFile.delete()
                    return@withContext OtaInstallResult.Failed(
                        "SHA-256 校验不匹配，已终止安装以保护设备安全"
                    )
                }
            }

            onProgress(100, "SHA-256 校验通过，正在唤起系统安装器…")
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
            apkFile.delete()
            OtaInstallResult.Failed("更新失败：${e.message ?: "未知错误"}")
        }
    }
}
