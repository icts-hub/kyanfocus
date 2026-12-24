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
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/**
 * Pure OkHttp Supabase Realtime WebSocket + REST client (Zero paid SDK, ¥0 Supabase Free Tier).
 * Subscribes to `public:focus_sessions` Postgres Changes so starting focus on Windows PC
 * locks this Android phone in <1 second!
 */
class SupabaseRealtimeClient(
    private val onRemoteFocusLockChanged: (locked: Boolean, subject: SubjectCode, minutes: Int, sessionId: String?) -> Unit
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val http = OkHttpClient.Builder()
        .pingInterval(20, TimeUnit.SECONDS)
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()

    private val refSeq = AtomicInteger(1)
    private var webSocket: WebSocket? = null
    private var heartbeatJob: Job? = null
    private var reconnectJob: Job? = null
    private var currentSettings: SyncSettings = SyncSettings()

    private val _connectionState = MutableStateFlow("未配置（本地离线）")
    val connectionState: StateFlow<String> = _connectionState.asStateFlow()

    fun connect(settings: SyncSettings) {
        currentSettings = settings
        disconnect(resetLabel = false)

        if (settings.supabaseUrl.isBlank() || settings.supabaseAnonKey.isBlank()) {
            _connectionState.value = "未配置（本地离线）"
            return
        }

        val wsBase = settings.supabaseUrl
            .trim()
            .trimEnd('/')
            .replace("https://", "wss://")
            .replace("http://", "ws://")
        val wsUrl = "$wsBase/realtime/v1/websocket?apikey=${settings.supabaseAnonKey.trim()}&vsn=1.0.0"

        _connectionState.value = "正在连接 Supabase Realtime…"
        val req = Request.Builder().url(wsUrl).build()

        webSocket = http.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                _connectionState.value = "Realtime 已连接 · 秒级联动待命"
                joinFocusSessionsChannel(ws, settings)
                startHeartbeat(ws)
            }

            override fun onMessage(ws: WebSocket, text: String) {
                handleRealtimeFrame(text)
            }

            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                _connectionState.value = "连接断开，5 秒后自动重连"
                scheduleReconnect()
            }

            override fun onClosed(ws: WebSocket, code: Int, reason: String) {
                _connectionState.value = "Realtime 已断开"
            }
        })
    }

    fun disconnect(resetLabel: Boolean = true) {
        heartbeatJob?.cancel()
        reconnectJob?.cancel()
        webSocket?.close(1000, "client_disconnect")
        webSocket = null
        if (resetLabel) {
            _connectionState.value = "已断开"
        }
    }

    private fun joinFocusSessionsChannel(ws: WebSocket, settings: SyncSettings) {
        val pgChange = JSONObject().apply {
            put("event", "*")
            put("schema", "public")
            put("table", "focus_sessions")
            if (settings.userId.isNotBlank()) {
                put("filter", "user_id=eq.${settings.userId.trim()}")
            }
        }
        val payload = JSONObject().apply {
            put("config", JSONObject().apply {
                put("broadcast", JSONObject().put("self", false))
                put("postgres_changes", JSONArray().put(pgChange))
            })
        }
        val frame = JSONObject().apply {
            put("topic", "realtime:public:focus_sessions")
            put("event", "phx_join")
            put("payload", payload)
            put("ref", refSeq.getAndIncrement().toString())
        }
        ws.send(frame.toString())
    }

    private fun startHeartbeat(ws: WebSocket) {
        heartbeatJob?.cancel()
        heartbeatJob = scope.launch {
            while (isActive) {
                delay(25_000)
                val hb = JSONObject().apply {
                    put("topic", "phoenix")
                    put("event", "heartbeat")
                    put("payload", JSONObject())
                    put("ref", refSeq.getAndIncrement().toString())
                }
                ws.send(hb.toString())
            }
        }
    }

    private fun scheduleReconnect() {
        reconnectJob?.cancel()
        reconnectJob = scope.launch {
            delay(5_000)
            if (currentSettings.supabaseUrl.isNotBlank()) {
                connect(currentSettings)
            }
        }
    }

    private fun handleRealtimeFrame(raw: String) {
        runCatching {
            val json = JSONObject(raw)
            if (json.optString("event") != "postgres_changes") return
            val data = json.optJSONObject("payload")?.optJSONObject("data") ?: return
            val record = data.optJSONObject("record") ?: return

            val status = record.optString("status", "")
            val lockPhone = record.optBoolean("lock_phone", false)
            val deviceOrigin = record.optString("device_origin", "desktop_win")
            val subject = SubjectCode.fromCode(record.optString("subject", "math1"))
            val plannedMinutes = record.optInt("planned_minutes", 50).coerceIn(5, 240)
            val sessionId = record.optString("id", "").ifBlank { null }

            if (deviceOrigin == "desktop_win") {
                val shouldLock = status == "active" && lockPhone
                onRemoteFocusLockChanged(shouldLock, subject, plannedMinutes, sessionId)
            }
        }
    }

    /**
     * Push Android forced-abandonment or accessibility escape attempt into Supabase `violation_logs`.
     */
    fun pushViolationLogAsync(
        settings: SyncSettings,
        violationType: String,
        offenderPackage: String?,
        abandonReason: String?
    ) {
        if (settings.supabaseUrl.isBlank() || settings.supabaseAnonKey.isBlank() || settings.userId.isBlank()) {
            return
        }
        scope.launch {
            runCatching {
                val endpoint = "${settings.supabaseUrl.trim().trimEnd('/')}/rest/v1/violation_logs"
                val bodyJson = JSONObject().apply {
                    put("user_id", settings.userId.trim())
                    put("plan_date", LocalDate.now().toString())
                    put("device", "android")
                    put("violation_type", violationType)
                    put("offender_process", offenderPackage ?: JSONObject.NULL)
                    put("abandon_reason", abandonReason ?: JSONObject.NULL)
                    put("cooldown_completed", abandonReason != null)
                }
                val req = Request.Builder()
                    .url(endpoint)
                    .addHeader("apikey", settings.supabaseAnonKey.trim())
                    .addHeader("Authorization", "Bearer ${settings.supabaseAnonKey.trim()}")
                    .addHeader("Content-Type", "application/json")
                    .post(bodyJson.toString().toRequestBody("application/json".toMediaType()))
                    .build()
                http.newCall(req).execute().close()
            }
        }
    }
}
