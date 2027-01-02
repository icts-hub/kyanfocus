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
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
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
    val (outerMath, middleMech, innerEng) = repository.ringProgress.collectAsState().value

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
            // 2. Hero Three-Ring Dial Card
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
                                KyanHaptics.tick(context)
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
                                        onClick = { repository.gradeMistake(firstDue.id, lvl) },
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
