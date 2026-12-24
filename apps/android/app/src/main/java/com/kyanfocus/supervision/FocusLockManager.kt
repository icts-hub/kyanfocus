package com.kyanfocus.supervision

import android.content.Context
import android.content.Intent
import com.kyanfocus.domain.FocusLockState
import com.kyanfocus.domain.SubjectCode
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Coordinates mobile focus locking triggered either locally or in <1 second by Windows PC
 * via Supabase Realtime. Shared between RealtimeSyncForegroundService, KyanAccessibilityService,
 * and FocusLockActivity.
 */
object FocusLockManager {

    private val _state = MutableStateFlow(FocusLockState())
    val state: StateFlow<FocusLockState> = _state.asStateFlow()

    val isLocked: Boolean
        get() = _state.value.isLocked

    /** Packages allowed even during active lock (phone dialer, system UI, settings for emergency, KyanFocus). */
    private val defaultWhitelist = setOf(
        "com.kyanfocus.android",
        "com.kyanfocus.android.debug",
        "com.android.systemui",
        "com.android.dialer",
        "com.google.android.dialer",
        "com.android.incallui",
        "com.android.phone",
        "com.android.emergency",
        "com.android.packageinstaller",
        "com.google.android.packageinstaller"
    )

    fun isPackageAllowedDuringLock(packageName: String?): Boolean {
        if (packageName.isNullOrBlank()) return true
        return defaultWhitelist.contains(packageName) || packageName.contains("inputmethod")
    }

    fun activateLock(
        context: Context,
        origin: String,
        subject: SubjectCode,
        taskTitle: String,
        durationSeconds: Int,
        sessionId: String? = null
    ) {
        _state.value = FocusLockState(
            isLocked = true,
            origin = origin,
            subject = subject,
            taskTitle = taskTitle,
            remainingSeconds = durationSeconds.coerceAtLeast(60),
            sessionId = sessionId,
            blockedSwitchCount = 0
        )
        launchLockScreen(context)
    }

    fun releaseLock() {
        _state.value = FocusLockState(isLocked = false)
    }

    fun recordBlockedSwitchAttempt() {
        val cur = _state.value
        if (cur.isLocked) {
            _state.value = cur.copy(blockedSwitchCount = cur.blockedSwitchCount + 1)
        }
    }

    fun decrementSecond() {
        val cur = _state.value
        if (!cur.isLocked) return
        if (cur.remainingSeconds <= 1) {
            releaseLock()
        } else {
            _state.value = cur.copy(remainingSeconds = cur.remainingSeconds - 1)
        }
    }

    fun launchLockScreen(context: Context) {
        val intent = Intent(context, FocusLockActivity::class.java).apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
            )
        }
        runCatching { context.startActivity(intent) }
    }
}
