package com.kyanfocus.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.domain.ExamBanksMobile
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.supervision.FocusLockManager
import com.kyanfocus.ui.theme.LocalKyanColors
import kotlinx.coroutines.delay

/**
 * Dedicated Flyme Small Window 5.0 Compact Floating HUD:
 * Automatically activates when KyanFocus runs inside a Meizu Flyme floating small window
 * (e.g. hovering above Bilibili / Netdisk / PDF reader while studying).
 * Zero bottom navigation clutter — instant timer, 15m anti-stuck countdown, and 1-tap flashcard flip.
 */
@Composable
fun FlymeSmallWindowHud(
    repository: KyanRepository,
    onJumpToAiCapture: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val tasks by repository.tasks.collectAsState()
    val mistakes by repository.mistakes.collectAsState()
    val nextTask = tasks.firstOrNull { !it.completed }

    val deck = remember(mistakes) {
        ExamBanksMobile.buildQuizDeck(repository.dueMistakes())
    }
    var cardIdx by remember { mutableIntStateOf(0) }
    var revealed by remember { mutableStateOf(false) }
    var stuckRunning by remember { mutableStateOf(false) }
    var stuckSec by remember { mutableIntStateOf(15 * 60) }

    LaunchedEffect(stuckRunning) {
        while (stuckRunning && stuckSec > 0) {
            delay(1000L)
            stuckSec -= 1
        }
        if (stuckSec == 0) {
            stuckRunning = false
            KyanHaptics.heavy(context)
        }
    }

    val card = deck.getOrNull(cardIdx % deck.size.coerceAtLeast(1))

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.bgCanvas)
            .verticalScroll(rememberScrollState())
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // Header: Compact Focus Trigger + 15m Stuck Timer
        KyanGroupedCard(padding = PaddingValues(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = nextTask?.title ?: "KyanFocus 小窗",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = colors.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    text = "%02d:%02d".format(stuckSec / 60, stuckSec % 60),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = if (stuckSec <= 180) colors.accentRed else colors.accentBlue
                )
            }
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                KyanSpringPillButton(
                    text = if (stuckRunning) "暂停 15m" else "15m 防死磕",
                    primary = stuckRunning,
                    onClick = {
                        if (stuckSec == 0) stuckSec = 15 * 60
                        stuckRunning = !stuckRunning
                    },
                    modifier = Modifier.weight(1f)
                )
                KyanSpringPillButton(
                    text = "锁屏专注",
                    primary = !stuckRunning,
                    onClick = {
                        FocusLockManager.activateLock(
                            context = context,
                            origin = "mobile",
                            subject = nextTask?.subject ?: SubjectCode.MATH1,
                            taskTitle = nextTask?.title ?: "小窗专注学习",
                            durationSeconds = (nextTask?.estimatedMinutes ?: 45).coerceAtMost(60) * 60
                        )
                    },
                    modifier = Modifier.weight(1f)
                )
            }
        }

        // Compact 1-Tap Flashcard (Tricky Vocab / 841 Formula / Due Mistake)
        if (card != null) {
            KyanGroupedCard(padding = PaddingValues(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${card.badge} · ${card.title}",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = colors.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = "换一张",
                        fontSize = 11.sp,
                        color = colors.accentBlue,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .clickable {
                                KyanHaptics.tick(context)
                                cardIdx += 1
                                revealed = false
                            }
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    text = card.prompt,
                    fontSize = 12.sp,
                    color = colors.textSecondary
                )
                Spacer(Modifier.height(8.dp))
                if (revealed) {
                    Text(
                        text = card.answer,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = colors.accentBlue
                    )
                    if (card.note.isNotBlank()) {
                        Spacer(Modifier.height(4.dp))
                        Text(text = card.note, fontSize = 11.sp, color = colors.textTertiary)
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        KyanSpringPillButton(
                            text = "再练",
                            primary = false,
                            onClick = {
                                KyanHaptics.gradeForgot(context)
                                if (card.badge == "到期错题") repository.gradeMistake(card.id, MasteryLevel.FORGOT)
                                cardIdx += 1
                                revealed = false
                            },
                            modifier = Modifier.weight(1f)
                        )
                        KyanSpringPillButton(
                            text = "掌握",
                            primary = true,
                            onClick = {
                                KyanHaptics.gradeMastered(context)
                                if (card.badge == "到期错题") repository.gradeMistake(card.id, MasteryLevel.MASTERED)
                                cardIdx += 1
                                revealed = false
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                } else {
                    KyanSpringPillButton(
                        text = "翻转核对",
                        primary = true,
                        onClick = {
                            KyanHaptics.tick(context)
                            revealed = true
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }

        // Quick 1-Tap Photo / AI Bridge Shortcut
        KyanSpringPillButton(
            text = "拍草稿 / AI 逐行纠错",
            primary = false,
            onClick = onJumpToAiCapture,
            modifier = Modifier.fillMaxWidth()
        )
    }
}
