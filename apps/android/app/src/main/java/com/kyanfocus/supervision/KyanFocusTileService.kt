package com.kyanfocus.supervision

import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import com.kyanfocus.KyanFocusApplication
import com.kyanfocus.domain.SubjectCode

/**
 * Android System Quick Settings Tile (下拉通知栏快捷磁贴):
 * 1-tap starts a 30-minute OLED Focus Lock from anywhere on Android without opening the app.
 */
class KyanFocusTileService : TileService() {

    override fun onStartListening() {
        super.onStartListening()
        syncTileVisualState()
    }

    override fun onClick() {
        super.onClick()
        val app = application as? KyanFocusApplication
        if (!FocusLockManager.isLocked) {
            val nextTask = app?.repository?.tasks?.value?.firstOrNull { !it.completed }
            FocusLockManager.activateLock(
                context = applicationContext,
                origin = "qs_tile",
                subject = nextTask?.subject ?: SubjectCode.MATH1,
                taskTitle = nextTask?.title ?: "快捷专注 30 分钟",
                durationSeconds = (nextTask?.estimatedMinutes ?: 30).coerceIn(15, 60) * 60
            )
        }

        syncTileVisualState()

        val lockIntent = Intent(this, FocusLockActivity::class.java).apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
            )
        }

        runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                val pending = PendingIntent.getActivity(
                    this,
                    20280,
                    lockIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                startActivityAndCollapse(pending)
            } else {
                @Suppress("DEPRECATION")
                startActivityAndCollapse(lockIntent)
            }
        }
    }

    private fun syncTileVisualState() {
        val tile = qsTile ?: return
        val lockState = FocusLockManager.state.value
        tile.label = "KyanFocus"
        if (lockState.isLocked) {
            tile.state = Tile.STATE_ACTIVE
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val remMin = (lockState.remainingSeconds / 60).coerceAtLeast(1)
                tile.subtitle = "专注中 ${remMin}m"
            }
        } else {
            tile.state = Tile.STATE_INACTIVE
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                tile.subtitle = "点击锁机"
            }
        }
        tile.updateTile()
    }
}
