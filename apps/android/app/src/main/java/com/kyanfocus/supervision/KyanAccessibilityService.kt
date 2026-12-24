package com.kyanfocus.supervision

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import com.kyanfocus.KyanFocusApplication

/**
 * High-Privilege Focus Lock Enforcement AccessibilityService (Module D):
 * - Runs strictly locally with `canRetrieveWindowContent="false"` (zero privacy scraping).
 * - Whenever `FocusLockManager.isLocked` is active (triggered locally or by Windows PC in <1s),
 *   any attempt to switch out to a non-whitelisted distracting app immediately snaps the user
 *   straight back to the OLED minimalist `FocusLockActivity` and logs the attempt.
 */
class KyanAccessibilityService : AccessibilityService() {

    private var lastPullBackMs: Long = 0L

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        if (!FocusLockManager.isLocked) return

        val pkg = event.packageName?.toString() ?: return
        if (FocusLockManager.isPackageAllowedDuringLock(pkg)) return

        val now = System.currentTimeMillis()
        if (now - lastPullBackMs < 650L) return
        lastPullBackMs = now

        FocusLockManager.recordBlockedSwitchAttempt()

        // Push non-blocking violation log to Supabase when configured
        val app = application as? KyanFocusApplication
        if (app != null) {
            app.realtimeClient.pushViolationLogAsync(
                settings = app.repository.settings.value,
                violationType = "non_whitelist_app",
                offenderPackage = pkg,
                abandonReason = null
            )
        }

        // Immediately pull user back to OLED minimalist Focus Lock Screen
        FocusLockManager.launchLockScreen(this)
    }

    override fun onInterrupt() {
        // No continuous resources to clean up
    }
}
