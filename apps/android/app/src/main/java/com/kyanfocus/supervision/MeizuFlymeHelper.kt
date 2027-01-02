package com.kyanfocus.supervision

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings

/**
 * Meizu 21 / Flyme AIOS System-Level Deep Integration Helper:
 * - Auto-links system Do Not Disturb (DND) when Focus Lock starts/ends.
 * - Direct deep links into Flyme Security Manager (com.meizu.safe) Keep-Alive & Battery whitelist.
 * - Direct deep link into Aicy Ring notification channel settings so Meizu 21's rear RGB breathing
 *   ring lights up on screen-off focus completion / alerts.
 */
object MeizuFlymeHelper {

    @Volatile
    private var previousInterruptionFilter: Int? = null

    fun isMeizuDevice(): Boolean =
        Build.MANUFACTURER.equals("meizu", ignoreCase = true) ||
            Build.BRAND.equals("meizu", ignoreCase = true)

    fun hasDndAccess(context: Context): Boolean {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return false
        return nm.isNotificationPolicyAccessGranted
    }

    fun openDndPolicySettings(context: Context) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }

    fun setFocusDndEnabled(context: Context, enable: Boolean) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return
        if (!nm.isNotificationPolicyAccessGranted) return
        runCatching {
            if (enable) {
                if (previousInterruptionFilter == null) {
                    previousInterruptionFilter = nm.currentInterruptionFilter
                }
                nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
            } else {
                val restore = previousInterruptionFilter ?: NotificationManager.INTERRUPTION_FILTER_ALL
                previousInterruptionFilter = null
                nm.setInterruptionFilter(restore)
            }
        }
    }

    fun openFlymeKeepAliveSettings(context: Context) {
        val flymeIntent = Intent("com.meizu.safe.security.SHOW_APPSEC").apply {
            putExtra("packageName", context.packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val launched = runCatching {
            context.startActivity(flymeIntent)
            true
        }.getOrDefault(false)

        if (!launched) {
            val fallback = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${context.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            runCatching { context.startActivity(fallback) }
        }
    }

    fun openBatteryOptimizationSettings(context: Context) {
        val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }

    fun openAicyRingChannelSettings(context: Context) {
        AicyNotificationHelper.ensureChannels(context)
        val intent = Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
            putExtra(Settings.EXTRA_CHANNEL_ID, AicyNotificationHelper.CHANNEL_AICY_PULSE)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val launched = runCatching {
            context.startActivity(intent)
            true
        }.getOrDefault(false)
        if (!launched) {
            openFlymeKeepAliveSettings(context)
        }
    }
}
