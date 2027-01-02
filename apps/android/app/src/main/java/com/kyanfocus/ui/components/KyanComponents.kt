package com.kyanfocus.ui.components

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.ui.theme.KyanMotion
import com.kyanfocus.ui.theme.KyanRadius
import com.kyanfocus.ui.theme.KyanStroke
import com.kyanfocus.ui.theme.LocalKyanColors

/**
 * Linear-motor Taptic-style HapticFeedback helper (Module D).
 */
object KyanHaptics {
    private fun vibrator(context: Context): Vibrator? =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }

    fun tick(context: Context) {
        val v = vibrator(context) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK))
        } else {
            v.vibrate(VibrationEffect.createOneShot(12L, VibrationEffect.DEFAULT_AMPLITUDE))
        }
    }

    fun click(context: Context) {
        val v = vibrator(context) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK))
        } else {
            v.vibrate(VibrationEffect.createOneShot(20L, VibrationEffect.DEFAULT_AMPLITUDE))
        }
    }

    fun heavy(context: Context) {
        val v = vibrator(context) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK))
        } else {
            v.vibrate(VibrationEffect.createOneShot(36L, VibrationEffect.DEFAULT_AMPLITUDE))
        }
    }

    /** Crisp double-detent celebration tuned for Meizu 21 mEngine Ultra 0916 X-axis linear motor. */
    fun taskComplete(context: Context) {
        val v = vibrator(context) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val comp = VibrationEffect.startComposition()
                .addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.75f, 0)
                .addPrimitive(VibrationEffect.Composition.PRIMITIVE_TICK, 1.0f, 55)
                .compose()
            v.vibrate(comp)
        } else {
            click(context)
        }
    }

    fun gradeMastered(context: Context) {
        val v = vibrator(context) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val comp = VibrationEffect.startComposition()
                .addPrimitive(VibrationEffect.Composition.PRIMITIVE_TICK, 0.6f, 0)
                .addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.9f, 45)
                .compose()
            v.vibrate(comp)
        } else {
            click(context)
        }
    }

    fun gradeForgot(context: Context) {
        val v = vibrator(context) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val comp = VibrationEffect.startComposition()
                .addPrimitive(VibrationEffect.Composition.PRIMITIVE_LOW_TICK, 0.7f, 0)
                .addPrimitive(VibrationEffect.Composition.PRIMITIVE_LOW_TICK, 0.85f, 70)
                .compose()
            v.vibrate(comp)
        } else {
            heavy(context)
        }
    }

    fun lockSnap(context: Context) {
        val v = vibrator(context) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val comp = VibrationEffect.startComposition()
                .addPrimitive(VibrationEffect.Composition.PRIMITIVE_THUD, 0.9f, 0)
                .addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.65f, 50)
                .compose()
            v.vibrate(comp)
        } else {
            heavy(context)
        }
    }
}

/**
 * Apple HIG Inset Grouped Card: 16dp corner radius, 0.5dp hairline separator, zero neon glow.
 */
@Composable
fun KyanGroupedCard(
    modifier: Modifier = Modifier,
    padding: PaddingValues = PaddingValues(16.dp),
    content: @Composable ColumnScope.() -> Unit
) {
    val colors = LocalKyanColors.current
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(KyanRadius.card))
            .background(colors.bgCard)
            .border(KyanStroke.hairline, colors.separator, RoundedCornerShape(KyanRadius.card))
            .padding(padding),
        content = content
    )
}

@Composable
fun KyanHairline(modifier: Modifier = Modifier) {
    val colors = LocalKyanColors.current
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(KyanStroke.hairline)
            .background(colors.separator)
    )
}

/**
 * Spring-animated pill button with unified press scale (0.97f), 48dp touch target, and haptic click.
 */
@Composable
fun KyanSpringPillButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    primary: Boolean = true,
    enabled: Boolean = true
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && enabled) KyanMotion.PRESS_SCALE else 1f,
        animationSpec = KyanMotion.iosSpring(),
        label = "pill_press_scale"
    )

    val bg = when {
        !enabled -> colors.fillControl.copy(alpha = 0.45f)
        primary -> colors.accentBlue
        else -> colors.fillControl
    }
    val fg = when {
        !enabled -> colors.textTertiary
        primary -> Color.White
        else -> colors.textPrimary
    }

    Box(
        modifier = modifier
            .scale(scale)
            .sizeIn(minHeight = 44.dp)
            .clip(RoundedCornerShape(KyanRadius.pill))
            .background(bg)
            .clickable(
                enabled = enabled,
                interactionSource = interactionSource,
                indication = null
            ) {
                KyanHaptics.click(context)
                onClick()
            }
            .padding(horizontal = 18.dp, vertical = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = text,
            color = fg,
            fontSize = 13.sp,
            fontWeight = if (primary) FontWeight.Medium else FontWeight.Normal
        )
    }
}

/**
 * Unified Apple Cool-Blue Tonal Three-Ring Dial (Outer Math 1 / Middle 841 / Inner English 1)
 * with spring sweep physics. Zero multi-color clutter.
 */
@Composable
fun KyanThreeRings(
    outerMath1: Float,
    middleMech841: Float,
    innerEnglish1: Float,
    modifier: Modifier = Modifier,
    size: Dp = 116.dp
) {
    val colors = LocalKyanColors.current
    val animOuter by animateFloatAsState(
        targetValue = outerMath1.coerceIn(0f, 1f),
        animationSpec = KyanMotion.iosSpring(),
        label = "ring_outer"
    )
    val animMiddle by animateFloatAsState(
        targetValue = middleMech841.coerceIn(0f, 1f),
        animationSpec = KyanMotion.iosSpring(),
        label = "ring_middle"
    )
    val animInner by animateFloatAsState(
        targetValue = innerEnglish1.coerceIn(0f, 1f),
        animationSpec = KyanMotion.iosSpring(),
        label = "ring_inner"
    )

    val overallPct = (((animOuter + animMiddle + animInner) / 3f) * 100f).toInt()

    Box(modifier = modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.size(size)) {
            val strokePx = (this.size.minDimension * 0.088f).coerceAtLeast(8f)
            val gapPx = strokePx * 0.42f
            val rings = listOf(
                Triple(0, animOuter, colors.ringOuter),
                Triple(1, animMiddle, colors.ringMiddle),
                Triple(2, animInner, colors.ringInner)
            )

            for ((idx, pct, ringColor) in rings) {
                val inset = strokePx / 2f + idx * (strokePx + gapPx)
                val arcSize = Size(this.size.width - inset * 2f, this.size.height - inset * 2f)
                val topLeft = Offset(inset, inset)

                drawArc(
                    color = colors.ringTrack,
                    startAngle = 0f,
                    sweepAngle = 360f,
                    useCenter = false,
                    topLeft = topLeft,
                    size = arcSize,
                    style = Stroke(width = strokePx, cap = StrokeCap.Round)
                )

                if (pct > 0.01f) {
                    drawArc(
                        color = ringColor,
                        startAngle = -90f,
                        sweepAngle = 360f * pct,
                        useCenter = false,
                        topLeft = topLeft,
                        size = arcSize,
                        style = Stroke(width = strokePx, cap = StrokeCap.Round)
                    )
                }
            }
        }

        Text(
            text = "$overallPct%",
            color = colors.textPrimary,
            fontSize = 18.sp,
            fontWeight = FontWeight.Light,
            style = androidx.compose.material3.MaterialTheme.typography.labelSmall.copy(
                fontSize = 18.sp,
                fontFeatureSettings = "tnum"
            )
        )
    }
}
