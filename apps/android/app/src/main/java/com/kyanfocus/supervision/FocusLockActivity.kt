package com.kyanfocus.supervision

import android.os.Build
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
import androidx.compose.foundation.layout.offset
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
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.KyanFocusApplication
import com.kyanfocus.domain.ExamBanksMobile
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.domain.MobileFlashCard
import com.kyanfocus.ui.components.KyanHaptics
import com.kyanfocus.ui.theme.KyanFocusTheme
import com.kyanfocus.ui.theme.LocalKyanColors
import kotlinx.coroutines.delay

/**
 * Pure OLED #000000 Minimalist Clock Focus Lock Screen & 3-Card Entertainment Quiz Pre-Gate:
 * - Downclocks 120Hz OLED (e.g. Meizu 21) to 60Hz during long focus blocks to conserve battery.
 * - Gently shifts clock ±6dp every 60s to prevent OLED burn-in.
 * - In `origin == "quiz_gate"`, requires passing 3 active-recall cards (due mistakes / English 1
 *   tricky words / 841 formulas) to earn a 10-minute grace pass; otherwise returns to study.
 */
class FocusLockActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        apply60HzOledDownclock()

        val app = application as KyanFocusApplication

        setContent {
            KyanFocusTheme(darkTheme = true) {
                val lockState by FocusLockManager.state.collectAsState()

                LaunchedEffect(lockState.isLocked) {
                    if (!lockState.isLocked) {
                        finish()
                    }
                }

                // 1 Hz countdown tick (only for timed focus locks, not quiz_gate)
                LaunchedEffect(lockState.isLocked, lockState.origin) {
                    while (lockState.isLocked && lockState.origin != "quiz_gate") {
                        delay(1000L)
                        FocusLockManager.decrementSecond()
                    }
                }

                BackHandler(enabled = lockState.isLocked) {
                    KyanHaptics.heavy(this@FocusLockActivity)
                }

                if (lockState.origin == "quiz_gate") {
                    val quizCards = remember {
                        ExamBanksMobile.buildQuizDeck(app.repository.dueMistakes()).take(3)
                    }
                    EntertainmentQuizGateContent(
                        cards = quizCards,
                        onGradeMistake = { id, lvl -> app.repository.gradeMistake(id, lvl) },
                        onPassedAll = {
                            KyanHaptics.taskComplete(this@FocusLockActivity)
                            DailyQuotaMonitor.grantQuizGracePass(10)
                            FocusLockManager.releaseLock(completedNaturally = false)
                            finish()
                        },
                        onReturnToStudy = {
                            KyanHaptics.click(this@FocusLockActivity)
                            FocusLockManager.releaseLock(completedNaturally = false)
                            finish()
                        }
                    )
                } else {
                    OledClockLockContent(
                        origin = lockState.origin,
                        subjectName = lockState.subject.displayName,
                        taskTitle = lockState.taskTitle,
                        remainingSeconds = lockState.remainingSeconds,
                        blockedAttempts = lockState.blockedSwitchCount,
                        onEmergencyAbandon = { reason ->
                            app.realtimeClient.pushViolationLogAsync(
                                settings = app.repository.settings.value,
                                violationType = "forced_abandon",
                                offenderPackage = packageName,
                                abandonReason = reason
                            )
                            FocusLockManager.releaseLock(completedNaturally = false)
                            finish()
                        }
                    )
                }
            }
        }
    }

    private fun apply60HzOledDownclock() {
        runCatching {
            val activeDisplay = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                display
            } else {
                @Suppress("DEPRECATION")
                windowManager.defaultDisplay
            } ?: return
            val mode60 = activeDisplay.supportedModes
                .filter { it.refreshRate in 55f..65f }
                .maxByOrNull { it.physicalWidth * it.physicalHeight }
                ?: return
            val attrs = window.attributes
            attrs.preferredDisplayModeId = mode60.modeId
            window.attributes = attrs
        }
    }
}

@Composable
private fun EntertainmentQuizGateContent(
    cards: List<MobileFlashCard>,
    onGradeMistake: (String, MasteryLevel) -> Unit,
    onPassedAll: () -> Unit,
    onReturnToStudy: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    var idx by remember { mutableIntStateOf(0) }
    var revealed by remember { mutableStateOf(false) }

    val card = cards.getOrNull(idx)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
            .padding(horizontal = 24.dp, vertical = 56.dp)
    ) {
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
                text = "先过 ${idx + 1}/${cards.size.coerceAtLeast(1)} 卡 · 放行 10 分钟",
                color = Color(0xFFF5F5F7),
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium
            )
        }

        if (card != null) {
            Column(
                modifier = Modifier
                    .align(Alignment.Center)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .background(Color(0xFF141416))
                    .border(0.5.dp, Color(0x28FFFFFF), RoundedCornerShape(20.dp))
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "${card.badge} · ${card.title}",
                    color = colors.accentBlue,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = card.prompt,
                    color = Color.White,
                    fontSize = 16.sp,
                    lineHeight = 23.sp
                )

                if (revealed) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color(0x1F0A84FF))
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = card.answer,
                            color = Color(0xFF7CC0FF),
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        if (card.note.isNotBlank()) {
                            Text(
                                text = card.note,
                                color = Color(0xFFAEAEB2),
                                fontSize = 12.sp
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Button(
                            onClick = {
                                KyanHaptics.gradeForgot(context)
                                if (card.badge == "到期错题") onGradeMistake(card.id, MasteryLevel.FORGOT)
                                revealed = false
                            },
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color(0xFF2C2C2E),
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text("没想起来", fontSize = 13.sp)
                        }
                        Button(
                            onClick = {
                                KyanHaptics.gradeMastered(context)
                                if (card.badge == "到期错题") onGradeMistake(card.id, MasteryLevel.MASTERED)
                                if (idx + 1 >= cards.size) {
                                    onPassedAll()
                                } else {
                                    idx += 1
                                    revealed = false
                                }
                            },
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = colors.accentBlue,
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text(
                                text = if (idx + 1 >= cards.size) "通关放行 10m" else "掌握 · 下一张",
                                fontSize = 13.sp
                            )
                        }
                    }
                } else {
                    Button(
                        onClick = {
                            KyanHaptics.tick(context)
                            revealed = true
                        },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = colors.accentBlue,
                            contentColor = Color.White
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text("核对答案", fontSize = 14.sp)
                    }
                }
            }
        }

        TextButton(
            onClick = onReturnToStudy,
            modifier = Modifier.align(Alignment.BottomCenter)
        ) {
            Text(
                text = "不刷了，直接回学习",
                color = Color(0xFF8E8E93),
                fontSize = 13.sp
            )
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
    var burnInPhase by remember { mutableIntStateOf(0) }

    // OLED Burn-In pixel shift every 60 seconds
    LaunchedEffect(Unit) {
        while (true) {
            delay(60_000L)
            burnInPhase = (burnInPhase + 1) % 4
        }
    }

    LaunchedEffect(showEmergency) {
        if (showEmergency) {
            cooldown = 30
            while (cooldown > 0) {
                delay(1000L)
                cooldown -= 1
            }
        }
    }

    val shiftOffset = when (burnInPhase) {
        1 -> IntOffset(6, -4)
        2 -> IntOffset(-6, 5)
        3 -> IntOffset(4, 6)
        else -> IntOffset(0, 0)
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
                text = when (origin) {
                    "desktop_win" -> "Windows 联动锁机 · $subjectName"
                    "face_down" -> "倒扣桌面锁机 · $subjectName"
                    "daily_quota" -> "娱乐限额锁机 · $subjectName"
                    else -> "专注锁机 · $subjectName"
                },
                color = Color(0xFFF5F5F7),
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium
            )
        }

        Column(
            modifier = Modifier
                .align(Alignment.Center)
                .offset { shiftOffset },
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
                    text = "已拦截 $blockedAttempts 次切出尝试",
                    color = colors.accentAmber,
                    fontSize = 12.sp
                )
            }
        }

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
                        text = "紧急放弃（30s 冷静期）",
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
                            text = "强制解锁将留红标",
                            color = Color(0xFFF5F5F7),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        )
                        Text(
                            text = if (cooldown > 0) "${cooldown}s" else "可确认",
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
                                text = "不少于 15 字的放弃理由…",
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
