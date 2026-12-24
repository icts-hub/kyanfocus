package com.kyanfocus.supervision

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.kyanfocus.KyanFocusApplication
import com.kyanfocus.MainActivity
import com.kyanfocus.R

/**
 * Low-footprint Foreground Service maintaining the Supabase Realtime WebSocket channel
 * so starting a focus session on Windows 11 locks this Android phone in <1 second.
 */
class RealtimeSyncForegroundService : Service() {

    override fun onCreate() {
        super.onCreate()
        ensureChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForeground(NOTIFICATION_ID, buildNotification())
        val app = application as KyanFocusApplication
        val cfg = app.repository.settings.value
        if (cfg.isGitHubSyncReady()) {
            app.gitHubSyncClient.startPolling(cfg) {
                app.repository.buildCloudPlanPayload("github-sync")
            }
        }
        if (cfg.supabaseUrl.isNotBlank() && cfg.supabaseAnonKey.isNotBlank()) {
            app.realtimeClient.connect(cfg)
        }
        return START_STICKY
    }

    override fun onDestroy() {
        val app = application as? KyanFocusApplication
        app?.gitHubSyncClient?.stopPolling()
        app?.realtimeClient?.disconnect()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channel = NotificationChannel(
                CHANNEL_ID,
                "KyanFocus 跨端联动锁机通道",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "保持与 Windows 电脑端毫秒级专注状态同步"
                setShowBadge(false)
            }
            nm.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(): Notification {
        val openIntent = Intent(this, MainActivity::class.java)
        val pending = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle("KyanFocus 跨端专注通道已待命")
            .setContentText("GitHub 私有仓 ETag 0 消耗监听中 · 电脑开专注手机自动切入锁屏")
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(pending)
            .build()
    }

    companion object {
        private const val CHANNEL_ID = "kyanfocus_realtime_sync"
        private const val NOTIFICATION_ID = 2028

        fun start(context: Context) {
            val intent = Intent(context, RealtimeSyncForegroundService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, RealtimeSyncForegroundService::class.java))
        }
    }
}
