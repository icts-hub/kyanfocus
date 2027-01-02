package com.kyanfocus.supervision

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.kyanfocus.MainActivity
import com.kyanfocus.R

/**
 * Dual-Channel Notification Engine tailored for Meizu 21 / Flyme AIOS:
 * 1. `kyanfocus_focus_ongoing` (IMPORTANCE_LOW, silent, no LED):
 *    Rich Lockscreen / Status-bar Ongoing Countdown Chronometer with progress bar.
 * 2. `kyanfocus_aicy_ring_pulse` (IMPORTANCE_HIGH, LED enabled):
 *    High-priority pulse channel that drives Meizu 21's rear Aicy Ring screen-off breathing light
 *    when a focus block completes, exam pacer switches segment, or remote PC sends alert.
 */
object AicyNotificationHelper {

    const val CHANNEL_FOCUS_ONGOING = "kyanfocus_focus_ongoing"
    const val CHANNEL_AICY_PULSE = "kyanfocus_aicy_ring_pulse"

    private const val NOTIF_ID_ONGOING = 2029
    private const val NOTIF_ID_PULSE = 2030

    private fun canPostNotifications(context: Context): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        }
        return true
    }

    fun ensureChannels(context: Context) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return

        val ongoing = NotificationChannel(
            CHANNEL_FOCUS_ONGOING,
            "专注倒计时常驻条",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "锁屏与通知栏实时显示当前考研专注倒计时（静音不闪光环）"
            setShowBadge(false)
            enableLights(false)
            enableVibration(false)
        }

        val pulse = NotificationChannel(
            CHANNEL_AICY_PULSE,
            "Aicy 灵动光环 · 专注节点提醒",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "在魅族「系统外观 → 灵动光环 → 通知光效」开启此通道后，倒扣桌面熄屏时也能通过背部光环提示专注完成与配速切换"
            enableLights(true)
            lightColor = 0xFF007AFF.toInt()
            enableVibration(true)
            setShowBadge(true)
        }

        nm.createNotificationChannel(ongoing)
        nm.createNotificationChannel(pulse)
    }

    fun showOngoingFocus(
        context: Context,
        subjectLabel: String,
        taskTitle: String,
        remainingSeconds: Int
    ) {
        if (!canPostNotifications(context)) return
        ensureChannels(context)
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return

        val lockIntent = Intent(context, FocusLockActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val pi = PendingIntent.getActivity(
            context,
            NOTIF_ID_ONGOING,
            lockIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val endEpochMs = System.currentTimeMillis() + remainingSeconds.coerceAtLeast(1) * 1000L
        val builder = NotificationCompat.Builder(context, CHANNEL_FOCUS_ONGOING)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle("专注中 · $subjectLabel")
            .setContentText(taskTitle)
            .setWhen(endEpochMs)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setOngoing(true)
            .setSilent(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setContentIntent(pi)

        nm.notify(NOTIF_ID_ONGOING, builder.build())
    }

    fun cancelOngoingFocus(context: Context) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return
        nm.cancel(NOTIF_ID_ONGOING)
    }

    fun fireAicyPulse(
        context: Context,
        title: String,
        body: String,
        isWarning: Boolean = false
    ) {
        if (!canPostNotifications(context)) return
        ensureChannels(context)
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return

        val openIntent = Intent(context, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val pi = PendingIntent.getActivity(
            context,
            NOTIF_ID_PULSE,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val lightColor = if (isWarning) 0xFFFF9500.toInt() else 0xFF007AFF.toInt()
        val notif = NotificationCompat.Builder(context, CHANNEL_AICY_PULSE)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setLights(lightColor, 800, 400)
            .setContentIntent(pi)
            .build()

        nm.notify(NOTIF_ID_PULSE, notif)
    }
}
