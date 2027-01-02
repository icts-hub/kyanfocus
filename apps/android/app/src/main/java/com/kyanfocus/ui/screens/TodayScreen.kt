package com.kyanfocus.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import com.kyanfocus.domain.ExamBanksMobile
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.domain.KaoyanCalendar
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.domain.MobileTask
import com.kyanfocus.supervision.FocusLockManager
import com.kyanfocus.supervision.UsageStatsHelper
import com.kyanfocus.ui.components.KyanGroupedCard
import com.kyanfocus.ui.components.KyanHairline
import com.kyanfocus.ui.components.KyanHaptics
import com.kyanfocus.ui.components.KyanSpringPillButton
import com.kyanfocus.ui.components.KyanThreeRings
import com.kyanfocus.ui.theme.LocalKyanColors
import java.time.LocalDate
import java.time.format.DateTimeFormatter

@Composable
fun TodayScreen(
    repository: KyanRepository,
    realtimeStatus: String,
    onJumpToMistakes: () -> Unit,
    onOpenPlanImport: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val activePlan by repository.activePlan.collectAsState()
    val tasks by repository.tasks.collectAsState()
    val mistakes by repository.mistakes.collectAsState()
    val settings by repository.settings.collectAsState()
    val studyUsage by repository.studyAppUsage.collectAsState()
    val (outerMath, middleMech, innerEng) = repository.ringProgress.collectAsState().value

    LaunchedEffect(settings.autoVocabCheckinMinutes) {
        repository.reconcileStudyAppUsage(context, notifyOnAutoCheckin = false)
    }

    val today = LocalDate.now()
    val daysLeft = KaoyanCalendar.daysUntilExam(today, activePlan.examDate)
    val phaseName = KaoyanCalendar.currentPhaseName(today, activePlan.startDate, activePlan.examDate)
    val dayIndex = KaoyanCalendar.studyDayIndex(today, activePlan.startDate, activePlan.examDate)
    val isShelved = repository.isCurrentlyShelved(today)
    val dueMistakes = mistakes.filter { it.nextReviewDate <= today.toString() }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.bgCanvas),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // 1. iOS Large Title + Editorial 2027-12-20 Countdown
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Bottom
            ) {
                Column {
                    Text(
                        text = "今日",
                        style = MaterialTheme.typography.headlineLarge,
                        color = colors.textPrimary
                    )
                    Text(
                        text = "${today.format(DateTimeFormatter.ofPattern("M 月 d 日"))} · $phaseName · Day $dayIndex",
                        style = MaterialTheme.typography.bodyMedium,
                        color = colors.textSecondary
                    )
                }

                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        text = "距 ${activePlan.examDate.replace("-", ".")} 初试",
                        fontSize = 11.sp,
                        color = colors.textTertiary
                    )
                    Text(
                        text = "$daysLeft 天",
                        fontSize = 24.sp,
                        fontWeight = FontWeight.Light,
                        color = colors.textPrimary,
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = 24.sp,
                            fontFeatureSettings = "tnum"
                        )
                    )
                }
            }
        }

        // Subtle Realtime Sync Status Strip
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(colors.accentBlue.copy(alpha = 0.08f))
                    .padding(horizontal = 14.dp, vertical = 9.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${activePlan.targetUniversity} · $realtimeStatus",
                    fontSize = 12.sp,
                    color = colors.accentBlue,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "导入计划",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.accentBlue,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .clickable {
                                KyanHaptics.click(context)
                                onOpenPlanImport()
                            }
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                    Text(
                        text = if (isShelved) "休战中" else "搁置 7 天",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.accentBlue,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .clickable {
                                KyanHaptics.click(context)
                                if (isShelved) repository.resumeEarlyToday() else repository.shelveForDays(7)
                            }
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
            }
        }

        if (isShelved) {
            // Serene Zero-Guilt Shelved Pause Card (synced with desktop Shelve & Reflow philosophy)
            item {
                KyanGroupedCard(padding = PaddingValues(20.dp)) {
                    Text(
                        text = "已搁置休战",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.accentBlue
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "搁置至 ${settings.shelvedUntilDate}",
                        style = MaterialTheme.typography.titleMedium,
                        color = colors.textPrimary
                    )
                    Spacer(Modifier.height(14.dp))
                    KyanSpringPillButton(
                        text = "今天恢复",
                        onClick = { repository.resumeEarlyToday() },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        } else {
            // 2. Hero Three-Ring Dial Card + Quick Exam-Score Tools (15m Anti-Stuck / 180m Pacer / Tricky Vocab)
            item {
                KyanGroupedCard(padding = PaddingValues(18.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(18.dp)
                    ) {
                        KyanThreeRings(
                            outerMath1 = outerMath,
                            middleMech841 = middleMech,
                            innerEnglish1 = innerEng,
                            size = 112.dp
                        )

                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            RingMetricRow(activePlan.math1Name, "${(outerMath * 100).toInt()}%", colors.ringOuter)
                            RingMetricRow(activePlan.mech841Name, "${(middleMech * 100).toInt()}%", colors.ringMiddle)
                            RingMetricRow(activePlan.english1Name, "${(innerEng * 100).toInt()}%", colors.ringInner)
                        }
                    }

                    if (settings.autoVocabCheckinMinutes > 0) {
                        Spacer(Modifier.height(12.dp))
                        KyanHairline()
                        Spacer(Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                val topSummary = if (!studyUsage.hasPermission) {
                                    "墨墨 / 不背单词 / 欧路 / 微信读书"
                                } else if (studyUsage.appBreakdown.isEmpty()) {
                                    "背词满 ${settings.autoVocabCheckinMinutes}m 自动闭合英语内环"
                                } else {
                                    studyUsage.appBreakdown.take(3).joinToString(" · ") {
                                        "${it.displayName} ${it.minutes}m"
                                    }
                                }
                                Text(
                                    text = if (studyUsage.vocabThresholdMet) {
                                        "无感联动 · 英语内环已自动闭合"
                                    } else {
                                        "无感联动 · 背词 ${studyUsage.vocabMinutes}/${settings.autoVocabCheckinMinutes}m"
                                    },
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = if (studyUsage.vocabThresholdMet) colors.accentBlue else colors.textPrimary
                                )
                                Text(
                                    text = topSummary,
                                    fontSize = 11.sp,
                                    color = colors.textTertiary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }

                            Text(
                                text = if (!studyUsage.hasPermission) "去授权" else "刷新",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium,
                                color = colors.accentBlue,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(colors.accentBlue.copy(alpha = 0.10f))
                                    .clickable {
                                        KyanHaptics.tick(context)
                                        if (!studyUsage.hasPermission) {
                                            UsageStatsHelper.openUsageAccessSettings(context)
                                        } else {
                                            repository.reconcileStudyAppUsage(context, notifyOnAutoCheckin = true)
                                        }
                                    }
                                    .padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }
                }
            }

            // 2.5 Compact Exam-Efficiency Toolbar (15m Stuck Timer / 180m Pacer / 841 Pitfalls / Tricky Vocab)
            item {
                var expandedTool by remember { mutableStateOf<String?>(null) }
                var stuckRunning by remember { mutableStateOf(false) }
                var stuckSec by remember { mutableIntStateOf(15 * 60) }
                var vocabIdx by remember { mutableIntStateOf(0) }
                var vocabRevealed by remember { mutableStateOf(false) }

                LaunchedEffect(stuckRunning) {
                    while (stuckRunning && stuckSec > 0) {
                        delay(1000L)
                        stuckSec -= 1
                    }
                    if (stuckSec == 0) {
                        stuckRunning = false
                        KyanHaptics.lockSnap(context)
                    }
                }

                KyanGroupedCard(padding = PaddingValues(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf(
                            "stuck" to if (stuckRunning) "%02d:%02d".format(stuckSec / 60, stuckSec % 60) else "15m 防死磕",
                            "pacer" to "180m 模考",
                            "vocab" to "熟词僻义"
                        ).forEach { (key, lbl) ->
                            KyanSpringPillButton(
                                text = lbl,
                                primary = expandedTool == key || (key == "stuck" && stuckRunning),
                                onClick = {
                                    expandedTool = if (expandedTool == key) null else key
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    if (expandedTool == "stuck") {
                        Spacer(Modifier.height(10.dp))
                        val elapsed = 15 * 60 - stuckSec
                        val phaseTxt = when {
                            stuckSec == 0 -> "15m 硬止损 · 立刻收卡"
                            elapsed >= 5 * 60 -> "5-12m · 可用 AI 看第一步提示"
                            else -> "0-5m · 独立拆解（暂不看答案）"
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(phaseTxt, fontSize = 12.sp, color = colors.accentBlue)
                            Text(
                                "%02d:%02d".format(stuckSec / 60, stuckSec % 60),
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Medium,
                                color = if (stuckSec <= 180) colors.accentRed else colors.textPrimary
                            )
                        }
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            KyanSpringPillButton(
                                text = if (stuckRunning) "暂停" else "开始 15m",
                                primary = true,
                                onClick = {
                                    if (stuckSec == 0) stuckSec = 15 * 60
                                    stuckRunning = !stuckRunning
                                },
                                modifier = Modifier.weight(1f)
                            )
                            KyanSpringPillButton(
                                text = "6m 盲做",
                                primary = false,
                                onClick = {
                                    stuckSec = 6 * 60
                                    stuckRunning = true
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    } else if (expandedTool == "pacer") {
                        Spacer(Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            ExamBanksMobile.PACER_PRESETS.forEach { preset ->
                                KyanSpringPillButton(
                                    text = preset.shortTitle,
                                    primary = false,
                                    onClick = {
                                        FocusLockManager.activateLock(
                                            context = context,
                                            origin = "mobile",
                                            subject = preset.subject,
                                            taskTitle = "${preset.shortTitle} · ${preset.segments.joinToString("→") { "${it.label}${it.minutes}m" }}",
                                            durationSeconds = preset.totalMinutes * 60
                                        )
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    } else if (expandedTool == "vocab") {
                        val card = ExamBanksMobile.ENGLISH1_TRICKY_CARDS[vocabIdx % ExamBanksMobile.ENGLISH1_TRICKY_CARDS.size]
                        Spacer(Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(card.title, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = colors.textPrimary)
                            Text(
                                "下一个 ›",
                                fontSize = 12.sp,
                                color = colors.accentBlue,
                                modifier = Modifier.clickable {
                                    KyanHaptics.tick(context)
                                    vocabIdx += 1
                                    vocabRevealed = false
                                }
                            )
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(card.prompt, fontSize = 12.sp, color = colors.textSecondary)
                        Spacer(Modifier.height(8.dp))
                        if (vocabRevealed) {
                            Text(card.answer, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = colors.accentBlue)
                            Text(card.note, fontSize = 11.sp, color = colors.textTertiary)
                        } else {
                            KyanSpringPillButton(
                                text = "显示考研僻义",
                                primary = true,
                                onClick = {
                                    KyanHaptics.tick(context)
                                    vocabRevealed = true
                                },
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }
                }
            }

            // 3. Core Must-Do Tasks (Tap play -> Enter OLED Clock Lock immediately!)
            item {
                Text(
                    text = "核心必做",
                    fontSize = 12.sp,
                    color = colors.textTertiary,
                    modifier = Modifier.padding(horizontal = 4.dp)
                )
                Spacer(Modifier.height(8.dp))
                KyanGroupedCard(padding = PaddingValues(vertical = 4.dp)) {
                    tasks.forEachIndexed { idx, task ->
                        MobileTaskRow(
                            task = task,
                            onToggle = {
                                if (!task.completed) KyanHaptics.taskComplete(context) else KyanHaptics.tick(context)
                                repository.toggleTaskComplete(task.id)
                            },
                            onStartLock = {
                                KyanHaptics.click(context)
                                FocusLockManager.activateLock(
                                    context = context,
                                    origin = "mobile",
                                    subject = task.subject,
                                    taskTitle = task.title,
                                    durationSeconds = task.estimatedMinutes.coerceAtMost(60) * 60
                                )
                            }
                        )
                        if (idx < tasks.lastIndex) {
                            KyanHairline(modifier = Modifier.padding(start = 52.dp))
                        }
                    }
                }
            }

            // 4. Quick Ebbinghaus Due Mistake Card
            item {
                KyanGroupedCard(padding = PaddingValues(16.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "到期错题",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                            color = colors.textSecondary
                        )
                        Text(
                            text = "${dueMistakes.size} 题待清 ›",
                            fontSize = 12.sp,
                            color = colors.accentBlue,
                            modifier = Modifier.clickable { onJumpToMistakes() }
                        )
                    }

                    Spacer(Modifier.height(10.dp))

                    val firstDue = dueMistakes.firstOrNull()
                    if (firstDue != null) {
                        var answerRevealed by remember(firstDue.id) { mutableStateOf(false) }
                        Text(
                            text = "${firstDue.bookRef} ${if (firstDue.pageNo.isNotBlank()) "P${firstDue.pageNo}" else ""} ${if (firstDue.questionNo.isNotBlank()) "#${firstDue.questionNo}" else ""}".trim(),
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Medium,
                            color = colors.textPrimary
                        )
                        Spacer(Modifier.height(8.dp))
                        if (answerRevealed) {
                            Text(
                                text = firstDue.coreInsight,
                                fontSize = 13.sp,
                                color = colors.textSecondary
                            )
                            Spacer(Modifier.height(12.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                MasteryLevel.entries.forEach { lvl ->
                                    KyanSpringPillButton(
                                        text = lvl.label,
                                        primary = lvl == MasteryLevel.MASTERED,
                                        onClick = {
                                            if (lvl == MasteryLevel.MASTERED) KyanHaptics.gradeMastered(context)
                                            else if (lvl == MasteryLevel.FORGOT) KyanHaptics.gradeForgot(context)
                                            repository.gradeMistake(firstDue.id, lvl)
                                        },
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                            }
                        } else {
                            KyanSpringPillButton(
                                text = "主动回忆 · 点击核对思路",
                                primary = true,
                                onClick = {
                                    KyanHaptics.tick(context)
                                    answerRevealed = true
                                },
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    } else {
                        Text(
                            text = "今日到期错题已清零",
                            fontSize = 13.sp,
                            color = colors.textTertiary
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun RingMetricRow(label: String, value: String, dotColor: Color) {
    val colors = LocalKyanColors.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(7.dp)
                    .clip(CircleShape)
                    .background(dotColor)
            )
            Text(text = label, fontSize = 13.sp, color = colors.textSecondary)
        }
        Text(
            text = value,
            fontSize = 15.sp,
            fontWeight = FontWeight.Medium,
            color = colors.textPrimary,
            style = MaterialTheme.typography.labelSmall.copy(
                fontSize = 15.sp,
                fontFeatureSettings = "tnum"
            )
        )
    }
}

@Composable
private fun MobileTaskRow(
    task: MobileTask,
    onToggle: () -> Unit,
    onStartLock: () -> Unit
) {
    val colors = LocalKyanColors.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .semantics(mergeDescendants = true) {}
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Hollow circular Apple checkbox (48dp touch wrapper)
        Box(
            modifier = Modifier
                .size(24.dp)
                .clip(CircleShape)
                .background(if (task.completed) colors.accentBlue else Color.Transparent)
                .border(
                    width = 1.6.dp,
                    color = if (task.completed) colors.accentBlue else colors.separator,
                    shape = CircleShape
                )
                .clickable(onClick = onToggle),
            contentAlignment = Alignment.Center
        ) {
            if (task.completed) {
                Icon(
                    imageVector = Icons.Rounded.Check,
                    contentDescription = "已完成",
                    tint = Color.White,
                    modifier = Modifier.size(14.dp)
                )
            }
        }

        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = task.title,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                color = if (task.completed) colors.textTertiary else colors.textPrimary,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = "${task.sourceRef} · ${task.slot} · ${task.estimatedMinutes}m",
                fontSize = 11.sp,
                color = colors.textTertiary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }

        if (!task.completed) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(CircleShape)
                    .background(colors.accentBlue.copy(alpha = 0.12f))
                    .clickable(onClick = onStartLock),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.PlayArrow,
                    contentDescription = "开始锁机专注",
                    tint = colors.accentBlue,
                    modifier = Modifier.size(18.dp)
                )
            }
        }
    }
}
