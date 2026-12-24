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
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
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
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Zero-cost, never-pausing, zero-touch automatic bidirectional sync & PC->Android focus lock client
 * backed by a private GitHub repository (`sync-state.json` + lightweight `sync-pulse.json`).
 *
 * Architecture:
 * - Any local Android change is debounced (800ms), pushed to `sync-state.json`, and immediately
 *   emits a ~250B wake signal (`sync-pulse.json` with `updatedBy = "android"` + new `stateSha`)
 *   so Windows Desktop detects it in <=4s and pulls automatically with zero user clicks!
 * - Android watches `sync-pulse.json` every 4s using `If-None-Match` (`ETag`):
 *   idle polls return `304 Not Modified` (0 bytes, ZERO GitHub API rate-limit consumption).
 *   When PC pushes an update or starts Focus Lock, Android pulls & updates UI/Widget/Lock in <=4s,
 *   and `triggerImmediateCheck()` fires immediately on `MainActivity.onResume()`.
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

    private val writeMutex = Mutex()
    private val shaCache = ConcurrentHashMap<String, String>()
    private val etagCache = ConcurrentHashMap<String, String>()
    private val pendingDirtyPush = AtomicBoolean(false)

    @Volatile
    private var lastKnownStateSha: String? = null

    @Volatile
    private var lastKnownFocusLock: JSONObject? = null

    private var pulsePollJob: Job? = null
    private var debouncePushJob: Job? = null
    private var currentSettings: SyncSettings = SyncSettings()

    private val _connectionState = MutableStateFlow("未配置（本地离线）")
    val connectionState: StateFlow<String> = _connectionState.asStateFlow()

    fun startPolling(
        settings: SyncSettings,
        payloadProvider: (() -> JSONObject)? = null
    ) {
        currentSettings = settings
        stopPolling(resetLabel = false)

        if (!settings.isGitHubSyncReady()) {
            _connectionState.value = "未配置（本地离线）"
            return
        }

        val repo = normalizeRepo(settings.githubRepo)
        _connectionState.value = "自动双向同步已开启（$repo · ETag 0 消耗）"

        // Immediate initial check on connect
        scope.launch {
            pollPulseCycle(settings, force = true, payloadProvider = payloadProvider)
        }

        // Unified 4-second ETag/304 pulse watcher (auto-pulls PC edits & triggers focus lock!)
        pulsePollJob = scope.launch {
            delay(4_000)
            while (isActive) {
                val backoffMs = pollPulseCycle(settings, force = false, payloadProvider = payloadProvider)
                delay(backoffMs ?: 4_000L)
            }
        }
    }

    fun stopPolling(resetLabel: Boolean = true) {
        pulsePollJob?.cancel()
        pulsePollJob = null
        if (resetLabel) {
            _connectionState.value = "已暂停"
        }
    }

    /**
     * Called on MainActivity.onResume() so returning to the app syncs immediately (0ms wait)
     * and flushes any offline queued local edits automatically.
     */
    fun triggerImmediateCheck(
        settings: SyncSettings,
        payloadProvider: (() -> JSONObject)? = null
    ) {
        if (!settings.isGitHubSyncReady()) return
        currentSettings = settings
        scope.launch {
            pollPulseCycle(settings, force = false, payloadProvider = payloadProvider)
        }
    }

    /**
     * Debounced (800ms) auto-push: writes `sync-state.json` and immediately writes `sync-pulse.json`
     * to wake up Windows Desktop automatically without requiring the user to tap Sync.
     */
    fun schedulePushSyncState(
        settings: SyncSettings,
        payloadProvider: () -> JSONObject
    ) {
        if (!settings.isGitHubSyncReady()) return
        currentSettings = settings
        pendingDirtyPush.set(true)
        debouncePushJob?.cancel()
        debouncePushJob = scope.launch {
            delay(800)
            pushSyncStateAndSignalInternal(settings, payloadProvider())
        }
    }

    fun pushSyncStateAsync(
        settings: SyncSettings,
        payload: JSONObject,
        onFinished: ((Boolean) -> Unit)? = null
    ) {
        if (!settings.isGitHubSyncReady()) {
            onFinished?.invoke(false)
            return
        }
        scope.launch {
            val ok = pushSyncStateAndSignalInternal(settings, payload)
            onFinished?.invoke(ok)
        }
    }

    fun pullSyncStateOnceAsync(settings: SyncSettings, onFinished: ((Boolean) -> Unit)? = null) {
        if (!settings.isGitHubSyncReady()) {
            onFinished?.invoke(false)
            return
        }
        scope.launch {
            val fetched = fetchJsonFile(settings, STATE_PATH, useEtag = false)
            val ok = if (fetched.json != null) {
                if (!fetched.sha.isNullOrBlank()) lastKnownStateSha = fetched.sha
                onRemotePlanProfileChanged(fetched.json)
                true
            } else {
                false
            }
            onFinished?.invoke(ok)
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
                                true to "GitHub 全自动同步已连通（$repo · $priv · 无需手动点同步）"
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
                    _connectionState.value = "自动双向同步已开启（$repo · ETag 0 消耗）"
                }
                onResult(result.first, result.second)
            }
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

    private suspend fun pushSyncStateAndSignalInternal(
        settings: SyncSettings,
        payload: JSONObject
    ): Boolean = writeMutex.withLock {
        val putState = putJsonFile(
            settings = settings,
            path = STATE_PATH,
            payload = payload,
            commitMessage = "sync(android): update ${payload.optString("plan_id", "plan")}"
        )
        if (!putState.ok) {
            pendingDirtyPush.set(true)
            return@withLock false
        }

        val nextSha = putState.sha ?: lastKnownStateSha
        if (!nextSha.isNullOrBlank()) {
            lastKnownStateSha = nextSha
        }
        pendingDirtyPush.set(false)

        // Emit lightweight wake signal so Windows Desktop auto-pulls within <=4s!
        val nowIso = Instant.now().toString()
        val pulse = JSONObject().apply {
            put("rev", System.currentTimeMillis())
            put("stateSha", nextSha ?: JSONObject.NULL)
            put("updatedBy", "android")
            put("updatedAt", nowIso)
            put("focusLock", lastKnownFocusLock ?: JSONObject.NULL)
        }
        putJsonFile(
            settings = settings,
            path = PULSE_PATH,
            payload = pulse,
            commitMessage = "pulse(android): notify desktop peer"
        )
        true
    }

    /**
     * One unified ETag/304 check cycle against `sync-pulse.json`.
     * Returns optional backoff duration in ms if rate-limited.
     */
    private suspend fun pollPulseCycle(
        settings: SyncSettings,
        force: Boolean,
        payloadProvider: (() -> JSONObject)?
    ): Long? {
        // Flush any queued offline local edits automatically when connectivity is back
        if (pendingDirtyPush.get() && payloadProvider != null) {
            pushSyncStateAndSignalInternal(settings, payloadProvider())
            return null
        }

        val pulseRes = fetchJsonFile(settings, PULSE_PATH, useEtag = !force)
        if (pulseRes.retryAfterMs != null) return pulseRes.retryAfterMs
        if (pulseRes.notModified) return null

        if (pulseRes.notFound) {
            // Backward compatibility: repo doesn't have sync-pulse.json yet -> check legacy files once
            pollLegacyFocusLock(settings)
            if (lastKnownStateSha == null) {
                val stateRes = fetchJsonFile(settings, STATE_PATH, useEtag = false)
                if (stateRes.json != null) {
                    if (!stateRes.sha.isNullOrBlank()) lastKnownStateSha = stateRes.sha
                    if (stateRes.json.optString("updated_by") != "android") {
                        onRemotePlanProfileChanged(stateRes.json)
                    }
                }
            }
            return null
        }

        val pulse = pulseRes.json ?: return null

        // 1. Handle remote focus lock state bundled inside pulse
        val lockObj = pulse.optJSONObject("focusLock")
        if (lockObj != null) {
            lastKnownFocusLock = lockObj
            applyFocusLockPayload(lockObj)
        }

        // 2. Auto-pull full sync-state.json whenever desktop pushed a new stateSha!
        val remoteStateSha = pulse.optString("stateSha", "").takeIf { it.isNotBlank() && it != "null" }
        val updatedBy = pulse.optString("updatedBy", "")
        val shouldPull =
            (updatedBy != "android" && remoteStateSha != null && remoteStateSha != lastKnownStateSha) ||
                (lastKnownStateSha == null && remoteStateSha != null)

        if (shouldPull) {
            val stateRes = fetchJsonFile(settings, STATE_PATH, useEtag = false)
            if (stateRes.json != null) {
                lastKnownStateSha = stateRes.sha ?: remoteStateSha
                if (stateRes.json.optString("updated_by") != "android" || force) {
                    onRemotePlanProfileChanged(stateRes.json)
                }
            }
        }
        return null
    }

    private fun pollLegacyFocusLock(settings: SyncSettings) {
        val lockRes = fetchJsonFile(settings, LOCK_PATH, useEtag = true)
        lockRes.json?.let { applyFocusLockPayload(it) }
    }

    private fun applyFocusLockPayload(obj: JSONObject) {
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

    private data class FetchResult(
        val json: JSONObject? = null,
        val sha: String? = null,
        val notModified: Boolean = false,
        val notFound: Boolean = false,
        val retryAfterMs: Long? = null
    )

    private data class PutResult(
        val ok: Boolean,
        val sha: String? = null
    )

    private fun fetchJsonFile(settings: SyncSettings, path: String, useEtag: Boolean): FetchResult {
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
                when (resp.code) {
                    304 -> FetchResult(notModified = true)
                    404 -> FetchResult(notFound = true)
                    403, 429 -> {
                        val sec = resp.header("Retry-After")?.toLongOrNull() ?: 25L
                        FetchResult(retryAfterMs = (sec * 1000L).coerceAtLeast(15_000L))
                    }
                    in 200..299 -> {
                        resp.header("ETag")?.let { etagCache[key] = it }
                        val wrapper = JSONObject(resp.body?.string().orEmpty())
                        val sha = wrapper.optString("sha", "").takeIf { it.isNotBlank() }
                        if (sha != null) shaCache[key] = sha
                        val contentB64 = wrapper.optString("content", "").replace(Regex("\\s+"), "")
                        if (contentB64.isBlank()) {
                            FetchResult(notFound = true)
                        } else {
                            val decoded = String(Base64.getDecoder().decode(contentB64), StandardCharsets.UTF_8)
                            FetchResult(json = JSONObject(decoded), sha = sha)
                        }
                    }
                    else -> FetchResult()
                }
            }
        }.getOrElse { FetchResult() }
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
    ): PutResult {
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
                PutResult(ok = true, sha = nextSha)
            } else {
                PutResult(ok = false)
            }
        }.getOrElse { PutResult(ok = false) }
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
        private const val PULSE_PATH = "sync-pulse.json"
        private const val LOCK_PATH = "focus-lock.json"
    }
}
