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
    private var lastStudySyncMs: Long = 0L
    private var lastObservedPackage: String? = null

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = event.packageName?.toString() ?: return
        val now = System.currentTimeMillis()
        val app = application as? KyanFocusApplication
        val prevPkg = lastObservedPackage
        lastObservedPackage = pkg

        // Zero-friction vocab/reading app auto-reconcile when exiting or studying in 墨墨/不背/欧路/微信读书
        if (app != null && app.repository.settings.value.autoVocabCheckinMinutes > 0) {
            val leftStudyApp = prevPkg != pkg && StudyAppTracker.isTrackedStudyPackage(prevPkg)
            val inStudyApp = StudyAppTracker.isTrackedStudyPackage(pkg)
            val minGap = if (leftStudyApp) 15_000L else 90_000L
            if ((leftStudyApp || inStudyApp) && now - lastStudySyncMs >= minGap) {
                lastStudySyncMs = now
                app.repository.reconcileStudyAppUsage(this, notifyOnAutoCheckin = true)
            }
        }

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

        // All-Day Entertainment App Daily Quota / 3-Card Quiz Pre-Gate Guard
        if (app == null) return
        val cfg = app.repository.settings.value
        val limitMins = cfg.dailyEntertainmentQuotaMinutes
        if (limitMins <= 0 && !cfg.entertainmentQuizGate) return
        if (!DailyQuotaMonitor.isDistractingPackage(pkg)) return
        if (DailyQuotaMonitor.hasActiveGracePass()) return
        if (now - lastQuotaCheckMs < 8_000L) return
        lastQuotaCheckMs = now

        val allCoreDone = app.repository.tasks.value.let { list ->
            list.isNotEmpty() && list.all { it.completed }
        }
        if (allCoreDone || app.repository.isCurrentlyShelved()) return

        if (limitMins > 0) {
            val quota = DailyQuotaMonitor.queryTodayStatus(this, limitMins)
            if (quota.exceeded) {
                FocusLockManager.activateLock(
                    context = this,
                    origin = "daily_quota",
                    subject = SubjectCode.MATH1,
                    taskTitle = "娱乐限额已满 (${quota.usedMinutes}/${quota.limitMinutes}m) · 回归学习",
                    durationSeconds = 15 * 60
                )
                return
            }
        }

        if (cfg.entertainmentQuizGate) {
            FocusLockManager.activateLock(
                context = this,
                origin = "quiz_gate",
                subject = SubjectCode.ENGLISH1,
                taskTitle = "先过 3 张微卡 · 放行 10 分钟",
                durationSeconds = 10 * 60
            )
        }
    }

    override fun onInterrupt() {
        // No continuous resources to clean up
    }
}
