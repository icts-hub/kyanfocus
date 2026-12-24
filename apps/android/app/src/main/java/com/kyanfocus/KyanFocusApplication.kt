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
        realtimeClient = SupabaseRealtimeClient { shouldLock, subject, minutes, sessionId ->
            if (shouldLock) {
                FocusLockManager.activateLock(
                    context = this,
                    origin = "desktop_win",
                    subject = subject,
                    taskTitle = "Windows 端正在专注 ${subject.displayName} · 手机自动联动锁定",
                    durationSeconds = minutes * 60,
                    sessionId = sessionId
                )
            } else if (FocusLockManager.state.value.origin == "desktop_win") {
                FocusLockManager.releaseLock()
            }
        }

        // Auto-connect Realtime channel if Supabase config was saved previously
        val cfg = repository.settings.value
        if (cfg.supabaseUrl.isNotBlank() && cfg.supabaseAnonKey.isNotBlank()) {
            realtimeClient.connect(cfg)
        }
    }
}
