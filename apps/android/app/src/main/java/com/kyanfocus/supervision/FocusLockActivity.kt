package com.kyanfocus.supervision

import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.KyanFocusApplication
import com.kyanfocus.ui.components.KyanHaptics
import com.kyanfocus.ui.theme.KyanFocusTheme
import com.kyanfocus.ui.theme.LocalKyanColors
import kotlinx.coroutines.delay

/**
 * Pure OLED #000000 Minimalist Clock Focus Lock Screen (Module D):
 * - Triggered within <1s when Windows PC starts a focus session or started on mobile.
 * - Intercepts Back gesture via `BackHandler`; emergency exit requires 30s cooldown + >=15-char reason
 *   and logs permanently to Supabase `violation_logs`.
 */
class FocusLockActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        setContent {
            KyanFocusTheme(darkTheme = true) {
                val lockState by FocusLockManager.state.collectAsState()

                LaunchedEffect(lockState.isLocked) {
                    if (!lockState.isLocked) {
                        finish()
                    }
                }

                // 1 Hz countdown tick
                LaunchedEffect(lockState.isLocked) {
                    while (lockState.isLocked) {
                        delay(1000L)
                        FocusLockManager.decrementSecond()
                    }
                }

                // Block casual Back gesture while locked
                BackHandler(enabled = lockState.isLocked) {
                    KyanHaptics.heavy(this@FocusLockActivity)
                }

                OledClockLockContent(
                    origin = lockState.origin,
                    subjectName = lockState.subject.displayName,
                    taskTitle = lockState.taskTitle,
                    remainingSeconds = lockState.remainingSeconds,
                    blockedAttempts = lockState.blockedSwitchCount,
                    onEmergencyAbandon = { reason ->
                        val app = application as KyanFocusApplication
                        app.realtimeClient.pushViolationLogAsync(
                            settings = app.repository.settings.value,
                            violationType = "forced_abandon",
                            offenderPackage = packageName,
                            abandonReason = reason
                        )
                        FocusLockManager.releaseLock()
                        finish()
                    }
                )
            }
        }
    }
}

@Composable
private fun OledClockLockContent(
    origin: String,
    subjectName: String,
    taskTitle: String,
    remainingSeconds: Int,
    blockedAttempts: Int,
    onEmergencyAbandon: (String) -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    var showEmergency by remember { mutableStateOf(false) }
    var cooldown by remember { mutableIntStateOf(30) }
    var reason by remember { mutableStateOf("") }

    LaunchedEffect(showEmergency) {
        if (showEmergency) {
            cooldown = 30
            while (cooldown > 0) {
                delay(1000L)
                cooldown -= 1
            }
        }
    }

    val mm = (remainingSeconds / 60).coerceAtLeast(0)
    val ss = (remainingSeconds % 60).coerceAtLeast(0)
    val clockText = "%02d:%02d".format(mm, ss)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
            .padding(horizontal = 28.dp, vertical = 56.dp)
    ) {
        // Top minimal status badge
        Row(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .clip(RoundedCornerShape(999.dp))
                .background(Color(0xFF161618))
                .border(0.5.dp, Color(0x33FFFFFF), RoundedCornerShape(999.dp))
                .padding(horizontal = 14.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(7.dp)
                    .clip(CircleShape)
                    .background(colors.accentBlue)
            )
            Text(
                text = if (origin == "desktop_win") "Windows 联动锁机中 · $subjectName" else "手机专注锁机中 · $subjectName",
                color = Color(0xFFF5F5F7),
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium
            )
        }

        // Center OLED Editorial Clock
        Column(
            modifier = Modifier.align(Alignment.Center),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = clockText,
                color = Color.White,
                fontSize = 76.sp,
                fontWeight = FontWeight.Light,
                letterSpacing = (-2).sp,
                style = androidx.compose.material3.MaterialTheme.typography.displaySmall.copy(
                    fontSize = 76.sp,
                    lineHeight = 82.sp,
                    fontFeatureSettings = "tnum"
                )
            )
            Spacer(modifier = Modifier.height(12.dp))
            Text(
                text = taskTitle,
                color = Color(0xFFAEAEB2),
                fontSize = 15.sp,
                textAlign = TextAlign.Center
            )
            if (blockedAttempts > 0) {
                Spacer(modifier = Modifier.height(14.dp))
                Text(
                    text = "无障碍服务已拦截 $blockedAttempts 次切出摸鱼尝试",
                    color = colors.accentAmber,
                    fontSize = 12.sp
                )
            }
        }

        // Bottom Emergency Unlock (30s Cooldown + >=15 chars Reason)
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            if (!showEmergency) {
                TextButton(
                    onClick = {
                        KyanHaptics.tick(context)
                        showEmergency = true
                    }
                ) {
                    Text(
                        text = "紧急放弃专注（需等待 30 秒冷静期并填写理由）",
                        color = Color(0xFF6E6E73),
                        fontSize = 12.sp
                    )
                }
            } else {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(Color(0xFF161618))
                        .border(0.5.dp, Color(0x33FFFFFF), RoundedCornerShape(18.dp))
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "强制解锁将记录至违规日志并留红标",
                            color = Color(0xFFF5F5F7),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        )
                        Text(
                            text = if (cooldown > 0) "冷静期 ${cooldown}s" else "可确认",
                            color = if (cooldown > 0) colors.accentAmber else colors.accentRed,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    OutlinedTextField(
                        value = reason,
                        onValueChange = { reason = it },
                        placeholder = {
                            Text(
                                text = "手打不少于 15 字的放弃理由…",
                                color = Color(0xFF8E8E93),
                                fontSize = 13.sp
                            )
                        },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 2,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedBorderColor = colors.accentBlue,
                            unfocusedBorderColor = Color(0x33FFFFFF)
                        )
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Button(
                            onClick = { showEmergency = false },
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color(0xFF2C2C2E),
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text("继续专注", fontSize = 13.sp)
                        }
                        val canUnlock = cooldown == 0 && reason.trim().length >= 15
                        Button(
                            onClick = {
                                KyanHaptics.heavy(context)
                                onEmergencyAbandon(reason.trim())
                            },
                            enabled = canUnlock,
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = colors.accentRed,
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text(
                                text = if (cooldown > 0) "等待 ${cooldown}s" else "确认放弃 (${reason.trim().length}/15)",
                                fontSize = 12.sp
                            )
                        }
                    }
                }
            }
        }
    }
}
