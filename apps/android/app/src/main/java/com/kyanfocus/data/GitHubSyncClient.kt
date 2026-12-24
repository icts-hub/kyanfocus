package com.kyanfocus.data

import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.domain.SyncSettings
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.time.Instant
import java.util.Base64
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/**
 * Zero-cost, never-pausing bidirectional sync & PC->Android focus lock client backed by
 * a private GitHub repository (`sync-state.json` + `focus-lock.json`).
 *
 * Uses HTTP Conditional Requests (`If-None-Match` / `ETag`):
 * GitHub returns `304 Not Modified` with ZERO API rate-limit consumption, allowing smooth
 * 6-second focus-lock polling and 15-second plan/progress sync all day at ¥0.
 */
class GitHubSyncClient(
    private val onRemoteFocusLockChanged: (
        locked: Boolean,
        subject: SubjectCode,
        remainingSeconds: Int,
        taskTitle: String,
        sessionId: String?
    ) -> Unit,
    private val onRemotePlanProfileChanged: (row: JSONObject) -> Unit = {}
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val http = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .build()

    private val shaCache = ConcurrentHashMap<String, String>()
    private val etagCache = ConcurrentHashMap<String, String>()

    private var lockPollJob: Job? = null
    private var statePollJob: Job? = null
    private var currentSettings: SyncSettings = SyncSettings()

    private val _connectionState = MutableStateFlow("未配置（本地离线）")
    val connectionState: StateFlow<String> = _connectionState.asStateFlow()

    fun startPolling(settings: SyncSettings) {
        currentSettings = settings
        stopPolling(resetLabel = false)

        if (!settings.isGitHubSyncReady()) {
            _connectionState.value = "未配置（本地离线）"
            return
        }

        val repo = normalizeRepo(settings.githubRepo)
        _connectionState.value = "GitHub 私有仓已连接（$repo · ETag 0 消耗）"

        // Immediate initial pull of plan + lock status
        pullSyncStateOnceAsync(settings)

        // 6-second ETag/304 focus-lock poller (PC start focus -> Android OLED clock lock)
        lockPollJob = scope.launch {
            while (isActive) {
                pollFocusLockOnce(settings)
                delay(6_000)
            }
        }

        // 15-second ETag/304 full state poller (plan, checkoffs, shelve ranges, mistakes)
        statePollJob = scope.launch {
            delay(4_000)
            while (isActive) {
                pollSyncStateIfModified(settings)
                delay(15_000)
            }
        }
    }

    fun stopPolling(resetLabel: Boolean = true) {
        lockPollJob?.cancel()
        statePollJob?.cancel()
        lockPollJob = null
        statePollJob = null
        if (resetLabel) {
            _connectionState.value = "已暂停"
        }
    }

    fun testConnectionAsync(
        settings: SyncSettings,
        onResult: (ok: Boolean, message: String) -> Unit
    ) {
        if (!settings.isGitHubSyncReady()) {
            scope.launch(Dispatchers.Main) {
                onResult(false, "请填写完整的私有仓库（如 owner/kyanfocus-data）与 Fine-grained PAT")
            }
            return
        }
        scope.launch {
            val repo = normalizeRepo(settings.githubRepo)
            val result = runCatching {
                val req = baseRequest("https://api.github.com/repos/$repo", settings.githubToken).get().build()
                http.newCall(req).execute().use { resp ->
                    when (resp.code) {
                        401 -> false to "Token 无效或已过期，请检查 Fine-grained PAT"
                        404 -> false to "未找到仓库 $repo，或 Token 未授权访问该仓库"
                        in 200..299 -> {
                            val obj = JSONObject(resp.body?.string().orEmpty())
                            val canPush = obj.optJSONObject("permissions")?.optBoolean("push", true) ?: true
                            if (!canPush) {
                                false to "该 Token 缺少 Contents: Read and write 写入权限"
                            } else {
                                val priv = if (obj.optBoolean("private", true)) "私有仓" else "公开仓"
                                true to "GitHub 同步通道已连通（$repo · $priv · ¥0 永不休眠）"
                            }
                        }
                        else -> false to "GitHub API 返回 HTTP ${resp.code}"
                    }
                }
            }.getOrElse { err ->
                false to "网络请求失败：${err.message ?: "请检查网络"}"
            }

            withContext(Dispatchers.Main) {
                if (result.first) {
                    _connectionState.value = "GitHub 私有仓已连接（$repo · ETag 0 消耗）"
                }
                onResult(result.first, result.second)
            }
        }
    }

    fun pushSyncStateAsync(settings: SyncSettings, payload: JSONObject, onFinished: ((Boolean) -> Unit)? = null) {
        if (!settings.isGitHubSyncReady()) {
            onFinished?.invoke(false)
            return
        }
        scope.launch {
            val ok = putJsonFile(
                settings = settings,
                path = STATE_PATH,
                payload = payload,
                commitMessage = "sync(android): update ${payload.optString("plan_id", "plan")}"
            )
            onFinished?.invoke(ok)
        }
    }

    fun pullSyncStateOnceAsync(settings: SyncSettings, onFinished: ((Boolean) -> Unit)? = null) {
        if (!settings.isGitHubSyncReady()) {
            onFinished?.invoke(false)
            return
        }
        scope.launch {
            val ok = fetchJsonFile(settings, STATE_PATH, useEtag = false)?.let { obj ->
                onRemotePlanProfileChanged(obj)
                true
            } ?: false
            onFinished?.invoke(ok)
        }
    }

    fun fetchStaticPlanUrlAsync(
        rawUrl: String,
        mirrorPrefix: String,
        onResult: (ok: Boolean, bodyOrError: String) -> Unit
    ) {
        val trimmed = rawUrl.trim()
        if (!trimmed.startsWith("http://", ignoreCase = true) &&
            !trimmed.startsWith("https://", ignoreCase = true)
        ) {
            scope.launch(Dispatchers.Main) {
                onResult(false, "请输入合法的 https:// 静态计划托管地址")
            }
            return
        }

        val prefix = mirrorPrefix.trim()
        val targetUrl = if (
            prefix.isNotEmpty() &&
            (trimmed.startsWith("https://raw.githubusercontent.com/") ||
                trimmed.startsWith("https://github.com/"))
        ) {
            val clean = if (prefix.endsWith("/")) prefix else "$prefix/"
            "$clean$trimmed"
        } else {
            trimmed
        }

        scope.launch {
            val result = runCatching {
                val req = Request.Builder()
                    .url(targetUrl)
                    .addHeader("Accept", "application/json, text/plain, */*")
                    .get()
                    .build()
                http.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        false to "静态计划拉取失败（HTTP ${resp.code}）"
                    } else {
                        val text = resp.body?.string().orEmpty()
                        if (text.isBlank()) false to "目标 URL 内容为空" else true to text
                    }
                }
            }.getOrElse { err ->
                false to "无法访问该 URL：${err.message ?: "请检查网络或镜像前缀"}"
            }

            withContext(Dispatchers.Main) {
                onResult(result.first, result.second)
            }
        }
    }

    private fun pollSyncStateIfModified(settings: SyncSettings) {
        val obj = fetchJsonFile(settings, STATE_PATH, useEtag = true) ?: return
        if (obj.optString("updated_by") != "android") {
            onRemotePlanProfileChanged(obj)
        }
    }

    private fun pollFocusLockOnce(settings: SyncSettings) {
        val obj = fetchJsonFile(settings, LOCK_PATH, useEtag = true) ?: return
        val origin = obj.optString("origin", "desktop_win")
        if (origin != "desktop_win") return

        val active = obj.optBoolean("active", false)
        val subject = SubjectCode.fromCode(obj.optString("subject", "math1"))
        val taskTitle = obj.optString("taskTitle", "Windows 端正在专注 · 手机自动联动锁定")
        val sessionId = obj.optString("sessionId", "").ifBlank { null }
        val plannedMinutes = obj.optInt("plannedMinutes", 50).coerceIn(5, 240)

        if (active) {
            val endsAtStr = obj.optString("endsAt", "")
            val remainingSec = runCatching {
                val endMs = Instant.parse(endsAtStr).toEpochMilli()
                ((endMs - System.currentTimeMillis()) / 1000L).toInt()
            }.getOrElse { plannedMinutes * 60 }

            if (remainingSec > 10) {
                onRemoteFocusLockChanged(true, subject, remainingSec, taskTitle, sessionId)
            }
        } else {
            onRemoteFocusLockChanged(false, subject, 0, taskTitle, sessionId)
        }
    }

    private fun fetchJsonFile(settings: SyncSettings, path: String, useEtag: Boolean): JSONObject? {
        val repo = normalizeRepo(settings.githubRepo)
        val branch = settings.githubBranch.trim().ifBlank { "main" }
        val key = "$repo|$branch|$path"

        val builder = baseRequest(
            "https://api.github.com/repos/$repo/contents/$path?ref=$branch",
            settings.githubToken
        )
        if (useEtag) {
            etagCache[key]?.let { builder.addHeader("If-None-Match", it) }
        }

        return runCatching {
            http.newCall(builder.get().build()).execute().use { resp ->
                if (resp.code == 304 || resp.code == 404 || !resp.isSuccessful) {
                    return@use null
                }
                resp.header("ETag")?.let { etagCache[key] = it }
                val wrapper = JSONObject(resp.body?.string().orEmpty())
                wrapper.optString("sha", "").takeIf { it.isNotBlank() }?.let { shaCache[key] = it }
                val contentB64 = wrapper.optString("content", "").replace(Regex("\\s+"), "")
                if (contentB64.isBlank()) return@use null
                val decoded = String(Base64.getDecoder().decode(contentB64), StandardCharsets.UTF_8)
                JSONObject(decoded)
            }
        }.getOrNull()
    }

    private fun fetchRemoteSha(settings: SyncSettings, path: String): String? {
        val repo = normalizeRepo(settings.githubRepo)
        val branch = settings.githubBranch.trim().ifBlank { "main" }
        val key = "$repo|$branch|$path"
        val req = baseRequest(
            "https://api.github.com/repos/$repo/contents/$path?ref=$branch",
            settings.githubToken
        ).get().build()

        return runCatching {
            http.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@use null
                val sha = JSONObject(resp.body?.string().orEmpty()).optString("sha", "")
                if (sha.isNotBlank()) {
                    shaCache[key] = sha
                    sha
                } else null
            }
        }.getOrNull()
    }

    private fun putJsonFile(
        settings: SyncSettings,
        path: String,
        payload: JSONObject,
        commitMessage: String
    ): Boolean {
        val repo = normalizeRepo(settings.githubRepo)
        val branch = settings.githubBranch.trim().ifBlank { "main" }
        val key = "$repo|$branch|$path"
        val contentB64 = Base64.getEncoder()
            .encodeToString(payload.toString(2).toByteArray(StandardCharsets.UTF_8))

        fun executePut(sha: String?): Pair<Int, String?> {
            val bodyJson = JSONObject().apply {
                put("message", commitMessage)
                put("content", contentB64)
                put("branch", branch)
                if (!sha.isNullOrBlank()) put("sha", sha)
            }
            val req = baseRequest("https://api.github.com/repos/$repo/contents/$path", settings.githubToken)
                .put(bodyJson.toString().toRequestBody("application/json".toMediaType()))
                .build()
            return http.newCall(req).execute().use { resp ->
                val respText = resp.body?.string().orEmpty()
                val nextSha = runCatching {
                    JSONObject(respText).optJSONObject("content")?.optString("sha", "")
                }.getOrNull()?.takeIf { it.isNotBlank() }
                resp.code to nextSha
            }
        }

        return runCatching {
            val initialSha = shaCache[key] ?: fetchRemoteSha(settings, path)
            var (code, nextSha) = executePut(initialSha)
            if (code == 409 || code == 422) {
                val freshSha = fetchRemoteSha(settings, path)
                val retry = executePut(freshSha)
                code = retry.first
                nextSha = retry.second
            }
            if (code in 200..299) {
                if (nextSha != null) shaCache[key] = nextSha
                true
            } else {
                false
            }
        }.getOrDefault(false)
    }

    private fun baseRequest(url: String, token: String): Request.Builder =
        Request.Builder()
            .url(url)
            .addHeader("Accept", "application/vnd.github+json")
            .addHeader("Authorization", "Bearer ${token.trim()}")
            .addHeader("X-GitHub-Api-Version", "2022-11-28")

    private fun normalizeRepo(raw: String): String =
        raw.trim()
            .removePrefix("https://github.com/")
            .removePrefix("http://github.com/")
            .removeSuffix(".git")
            .trim('/')

    companion object {
        private const val STATE_PATH = "sync-state.json"
        private const val LOCK_PATH = "focus-lock.json"
    }
}
