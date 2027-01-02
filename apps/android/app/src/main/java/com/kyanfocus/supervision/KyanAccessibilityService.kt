package com.kyanfocus.supervision

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import com.kyanfocus.KyanFocusApplication
import com.kyanfocus.domain.SubjectCode

/**
 * High-Privilege Focus Lock & All-Day Daily Quota AccessibilityService:
 * 1. During active focus lock: snaps any non-whitelisted app switch back to FocusLockActivity.
 * 2. Outside manual focus: enforces daily entertainment app time quota (UsageStatsManager)
 *    whenever today's core tasks remain unfinished.
 */
class KyanAccessibilityService : AccessibilityService() {

    private var lastPullBackMs: Long = 0L
    private var lastQuotaCheckMs: Long = 0L

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = event.packageName?.toString() ?: return
        val now = System.currentTimeMillis()
        val app = application as? KyanFocusApplication

        if (FocusLockManager.isLocked) {
            if (FocusLockManager.isPackageAllowedDuringLock(pkg)) return
            if (now - lastPullBackMs < 650L) return
            lastPullBackMs = now

            FocusLockManager.recordBlockedSwitchAttempt()
            if (app != null) {
                app.realtimeClient.pushViolationLogAsync(
                    settings = app.repository.settings.value,
                    violationType = "non_whitelist_app",
                    offenderPackage = pkg,
                    abandonReason = null
                )
            }
            FocusLockManager.launchLockScreen(this)
            return
        }

        // All-Day Entertainment App Daily Quota Guard (even when user never manually started a timer!)
        if (app == null) return
        val limitMins = app.repository.settings.value.dailyEntertainmentQuotaMinutes
        if (limitMins <= 0) return
        if (!DailyQuotaMonitor.isDistractingPackage(pkg)) return
        if (now - lastQuotaCheckMs < 8_000L) return
        lastQuotaCheckMs = now

        val allCoreDone = app.repository.tasks.value.let { list ->
            list.isNotEmpty() && list.all { it.completed }
        }
        if (allCoreDone || app.repository.isCurrentlyShelved()) return

        val quota = DailyQuotaMonitor.queryTodayStatus(this, limitMins)
        if (quota.exceeded) {
            FocusLockManager.activateLock(
                context = this,
                origin = "daily_quota",
                subject = SubjectCode.MATH1,
                taskTitle = "娱乐限额已满 (${quota.usedMinutes}/${quota.limitMinutes}m) · 回归学习",
                durationSeconds = 15 * 60
            )
        }
    }

    override fun onInterrupt() {
        // No continuous resources to clean up
    }
}
