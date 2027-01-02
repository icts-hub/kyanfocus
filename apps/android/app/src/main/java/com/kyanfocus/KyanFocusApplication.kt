package com.kyanfocus

import android.app.Application
import com.kyanfocus.data.GitHubSyncClient
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.data.SupabaseRealtimeClient
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.supervision.AicyNotificationHelper
import com.kyanfocus.supervision.FaceDownLockMonitor
import com.kyanfocus.supervision.FocusLockManager

class KyanFocusApplication : Application() {

    lateinit var repository: KyanRepository
        private set

    lateinit var gitHubSyncClient: GitHubSyncClient
        private set

    lateinit var realtimeClient: SupabaseRealtimeClient
        private set

    private lateinit var faceDownMonitor: FaceDownLockMonitor

    override fun onCreate() {
        super.onCreate()
        repository = KyanRepository(this)
        AicyNotificationHelper.ensureChannels(this)
        FocusLockManager.onFocusLockCompleted = { subject, taskTitle, elapsedSec ->
            repository.recordCompletedMobileFocus(subject, taskTitle, (elapsedSec / 60).coerceAtLeast(1))
        }
        faceDownMonitor = FaceDownLockMonitor(this) {
            val next = repository.tasks.value.firstOrNull { !it.completed }
            FaceDownLockMonitor.triggerQuickDeskFocus(
                context = this,
                taskTitle = next?.title ?: "倒扣桌面 · 专注学习",
                subject = next?.subject ?: SubjectCode.MATH1
            )
        }
        syncFaceDownSensor(repository.settings.value.faceDownAutoLock)

        gitHubSyncClient = GitHubSyncClient(
            onRemoteFocusLockChanged = { shouldLock, subject, remainingSeconds, taskTitle, sessionId ->
                if (shouldLock) {
                    val subjectLabel = repository.activePlan.value.subjectName(subject)
                    FocusLockManager.activateLock(
                        context = this,
                        origin = "desktop_win",
                        subject = subject,
                        taskTitle = taskTitle.ifBlank { "Windows 端正在专注 $subjectLabel · 手机自动联动锁定" },
                        durationSeconds = remainingSeconds.coerceAtLeast(60),
                        sessionId = sessionId
                    )
                } else if (FocusLockManager.state.value.origin == "desktop_win") {
                    FocusLockManager.releaseLock()
                }
            },
            onRemotePlanProfileChanged = { row ->
                repository.applyRemotePlanProfile(row)
            }
        )

        realtimeClient = SupabaseRealtimeClient(
            onRemoteFocusLockChanged = { shouldLock, subject, minutes, sessionId ->
                if (shouldLock) {
                    val subjectLabel = repository.activePlan.value.subjectName(subject)
                    FocusLockManager.activateLock(
                        context = this,
                        origin = "desktop_win",
                        subject = subject,
                        taskTitle = "Windows 端正在专注 $subjectLabel · 手机自动联动锁定",
                        durationSeconds = minutes * 60,
                        sessionId = sessionId
                    )
                } else if (FocusLockManager.state.value.origin == "desktop_win") {
                    FocusLockManager.releaseLock()
                }
            },
            onRemotePlanProfileChanged = { row ->
                repository.applyRemotePlanProfile(row)
            }
        )

        // Push local Android changes automatically (debounced 800ms + wake signal to PC!)
        repository.onLocalStateChanged = {
            val cfg = repository.settings.value
            if (cfg.isGitHubSyncReady()) {
                gitHubSyncClient.schedulePushSyncState(cfg) {
                    repository.buildCloudPlanPayload("github-sync")
                }
            }
            if (cfg.supabaseUrl.isNotBlank() && cfg.supabaseAnonKey.isNotBlank() && cfg.userId.isNotBlank()) {
                val payload = repository.buildCloudPlanPayload(cfg.userId.trim())
                realtimeClient.pushPlanProfileAsync(cfg, payload)
            }
        }

        // Auto-start GitHub Private Repo ETag/304 pulse watcher & optional Supabase Realtime on launch
        val cfg = repository.settings.value
        if (cfg.isGitHubSyncReady()) {
            gitHubSyncClient.startPolling(cfg) {
                repository.buildCloudPlanPayload("github-sync")
            }
        }
        if (cfg.supabaseUrl.isNotBlank() && cfg.supabaseAnonKey.isNotBlank()) {
            realtimeClient.connect(cfg)
        }
        repository.reconcileStudyAppUsage(this, notifyOnAutoCheckin = false)
    }

    fun syncFaceDownSensor(enabled: Boolean) {
        if (!::faceDownMonitor.isInitialized) return
        if (enabled) faceDownMonitor.start() else faceDownMonitor.stop()
    }

    fun onAppForegrounded() {
        val cfg = repository.settings.value
        syncFaceDownSensor(cfg.faceDownAutoLock)
        repository.reconcileStudyAppUsage(this, notifyOnAutoCheckin = true)
        if (cfg.isGitHubSyncReady()) {
            gitHubSyncClient.triggerImmediateCheck(cfg) {
                repository.buildCloudPlanPayload("github-sync")
            }
        }
    }
}
