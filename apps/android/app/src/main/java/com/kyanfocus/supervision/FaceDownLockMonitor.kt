package com.kyanfocus.supervision

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.ui.components.KyanHaptics

/**
 * Battery-friendly Face-Down Desk Auto-Focus Sensor Monitor (Meizu 21 Flip-to-Focus):
 * Detects screen placed face-down on desk (accelerometer z < -8.5 m/s² + proximity near)
 * held steadily for 2 seconds -> triggers tactile mEngine click + OLED 60Hz Focus Lock + DND.
 */
class FaceDownLockMonitor(
    private val context: Context,
    private val onFaceDownTriggered: () -> Unit
) : SensorEventListener {

    private val sensorManager =
        context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager

    private var active = false
    private var isFaceDownAccel = false
    private var isProximityNear = false
    private var faceDownSinceMs: Long = 0L
    private var lastTriggerMs: Long = 0L

    fun start() {
        if (active || sensorManager == null) return
        val accel = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        val prox = sensorManager.getDefaultSensor(Sensor.TYPE_PROXIMITY)
        if (accel == null) return
        active = true
        isFaceDownAccel = false
        isProximityNear = prox == null // If device has no proximity sensor, rely on accel alone
        faceDownSinceMs = 0L
        sensorManager.registerListener(this, accel, SensorManager.SENSOR_DELAY_NORMAL)
        if (prox != null) {
            sensorManager.registerListener(this, prox, SensorManager.SENSOR_DELAY_NORMAL)
        }
    }

    fun stop() {
        if (!active || sensorManager == null) return
        active = false
        sensorManager.unregisterListener(this)
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event == null || !active || FocusLockManager.isLocked) {
            faceDownSinceMs = 0L
            return
        }
        val now = System.currentTimeMillis()
        when (event.sensor.type) {
            Sensor.TYPE_ACCELEROMETER -> {
                val z = event.values.getOrNull(2) ?: 0f
                val x = kotlin.math.abs(event.values.getOrNull(0) ?: 0f)
                val y = kotlin.math.abs(event.values.getOrNull(1) ?: 0f)
                isFaceDownAccel = z < -8.5f && x < 2.8f && y < 2.8f
            }
            Sensor.TYPE_PROXIMITY -> {
                val maxRange = event.sensor.maximumRange.coerceAtLeast(1f)
                val d = event.values.getOrNull(0) ?: maxRange
                isProximityNear = d < maxRange.coerceAtMost(5f)
            }
        }

        if (isFaceDownAccel && isProximityNear) {
            if (faceDownSinceMs == 0L) {
                faceDownSinceMs = now
            } else if (now - faceDownSinceMs >= 2_000L && now - lastTriggerMs >= 15_000L) {
                lastTriggerMs = now
                faceDownSinceMs = 0L
                KyanHaptics.lockSnap(context)
                onFaceDownTriggered()
            }
        } else {
            faceDownSinceMs = 0L
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    companion object {
        fun triggerQuickDeskFocus(context: Context, taskTitle: String, subject: SubjectCode) {
            FocusLockManager.activateLock(
                context = context,
                origin = "face_down",
                subject = subject,
                taskTitle = taskTitle.ifBlank { "倒扣桌面 · 静心专注" },
                durationSeconds = 45 * 60
            )
        }
    }
}
