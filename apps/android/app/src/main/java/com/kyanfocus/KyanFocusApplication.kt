package com.kyanfocus

import android.app.Application
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.data.SupabaseRealtimeClient
import com.kyanfocus.supervision.FocusLockManager

class KyanFocusApplication : Application() {

    lateinit var repository: KyanRepository
        private set

    lateinit var realtimeClient: SupabaseRealtimeClient
        private set

    override fun onCreate() {
        super.onCreate()
        repository = KyanRepository(this)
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

        // Push local Android changes (imported plan, task checkoff, shelve pause, mistake grade) back to PC in <1s
        repository.onLocalStateChanged = {
            val cfg = repository.settings.value
            if (cfg.supabaseUrl.isNotBlank() && cfg.supabaseAnonKey.isNotBlank() && cfg.userId.isNotBlank()) {
                val payload = repository.buildCloudPlanPayload(cfg.userId.trim())
                realtimeClient.pushPlanProfileAsync(cfg, payload)
            }
        }

        // Auto-connect Realtime channel & pull latest Desktop plan if Supabase config is saved
        val cfg = repository.settings.value
        if (cfg.supabaseUrl.isNotBlank() && cfg.supabaseAnonKey.isNotBlank()) {
            realtimeClient.connect(cfg)
        }
    }
}
