package com.kyanfocus.ui.screens

import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.ai.WebAiBridge
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.domain.KaoyanCalendar
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.ui.components.KyanGroupedCard
import com.kyanfocus.ui.components.KyanHaptics
import com.kyanfocus.ui.components.KyanSpringPillButton
import com.kyanfocus.ui.theme.LocalKyanColors

/**
 * Mobile Mistakes & Zero-Cost Web Flagship AI Camera/Share Bridge Screen (Modules C & F).
 */
@Composable
fun MistakesAiScreen(
    repository: KyanRepository,
    incomingSharedImageUri: Uri?,
    onConsumedSharedImage: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val mistakes by repository.mistakes.collectAsState()
    val settings by repository.settings.collectAsState()

    var pendingPhotoUri by remember { mutableStateOf<Uri?>(null) }
    var tempCameraUri by remember { mutableStateOf<Uri?>(null) }
    var selectedScenario by remember { mutableStateOf(KaoyanCalendar.AI_SCENARIOS.first()) }
    var bookRef by remember { mutableStateOf("") }
    var coreInsight by remember { mutableStateOf("") }

    LaunchedEffect(incomingSharedImageUri) {
        if (incomingSharedImageUri != null) {
            pendingPhotoUri = incomingSharedImageUri
            onConsumedSharedImage()
        }
    }

    val cameraLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { ok ->
        if (ok && tempCameraUri != null) {
            pendingPhotoUri = tempCameraUri
            KyanHaptics.click(context)
        }
    }

    val galleryLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            pendingPhotoUri = uri
            KyanHaptics.click(context)
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.bgCanvas),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Column {
                Text(
                    text = "错题与网页 AI",
                    style = MaterialTheme.typography.headlineLarge,
                    color = colors.textPrimary
                )
                Text(
                    text = "拍照或系统分享题目 → 0 成本桥接网页旗舰 AI → 一键入库艾宾浩斯队列",
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.textSecondary
                )
            }
        }

        // 1. Zero-Cost Web AI Photo / System Share Bridge Card
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Text(
                    text = "拍照 / 分享答疑桥接（¥0 API 成本）",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = colors.textPrimary
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = if (pendingPhotoUri != null) {
                        "已载入题目照片，选择场景后自动复制提示词并唤起 ${settings.webAiUrl}"
                    } else {
                        "拍摄题目或从相册/微信直接系统分享到 KyanFocus"
                    },
                    fontSize = 12.sp,
                    color = if (pendingPhotoUri != null) colors.accentBlue else colors.textSecondary
                )

                Spacer(Modifier.height(12.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    KyanSpringPillButton(
                        text = "拍照识题",
                        primary = true,
                        onClick = {
                            val uri = WebAiBridge.createCameraPhotoUri(context)
                            tempCameraUri = uri
                            cameraLauncher.launch(uri)
                        },
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = "从相册选图",
                        primary = false,
                        onClick = { galleryLauncher.launch("image/*") },
                        modifier = Modifier.weight(1f)
                    )
                }

                Spacer(Modifier.height(12.dp))

                // 3 Preset Scenarios
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    KaoyanCalendar.AI_SCENARIOS.forEach { sc ->
                        val active = sc.id == selectedScenario.id
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(
                                    if (active) colors.accentBlue.copy(alpha = 0.11f)
                                    else colors.fillControl.copy(alpha = 0.65f)
                                )
                                .clickable {
                                    KyanHaptics.tick(context)
                                    selectedScenario = sc
                                }
                                .padding(horizontal = 12.dp, vertical = 9.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = sc.label,
                                fontSize = 13.sp,
                                fontWeight = if (active) FontWeight.Medium else FontWeight.Normal,
                                color = if (active) colors.accentBlue else colors.textPrimary
                            )
                            Text(
                                text = if (active) "已选" else "选择",
                                fontSize = 11.sp,
                                color = if (active) colors.accentBlue else colors.textTertiary
                            )
                        }
                    }
                }

                Spacer(Modifier.height(12.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    KyanSpringPillButton(
                        text = "复制提示词并打开网页 AI",
                        primary = true,
                        onClick = {
                            WebAiBridge.launchWebAiWithBridge(
                                context = context,
                                webAiUrl = settings.webAiUrl,
                                scenario = selectedScenario,
                                imageUri = pendingPhotoUri
                            )
                            Toast.makeText(
                                context,
                                "已复制「${selectedScenario.shortLabel}」提示词并打开网页 AI",
                                Toast.LENGTH_SHORT
                            ).show()
                        },
                        modifier = Modifier.weight(1f)
                    )
                    if (pendingPhotoUri != null) {
                        KyanSpringPillButton(
                            text = "直接分享图文",
                            primary = false,
                            onClick = {
                                WebAiBridge.sharePhotoDirectlyToApp(
                                    context = context,
                                    imageUri = pendingPhotoUri!!,
                                    scenario = selectedScenario
                                )
                            }
                        )
                    }
                }
            }
        }

        // 2. Quick 1-Tap Flowback into Ebbinghaus Queue
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Text(
                    text = "听懂后一键沉淀错题（Anki-Lite）",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = colors.textPrimary
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = bookRef,
                    onValueChange = { bookRef = it },
                    placeholder = { Text("书名 / 页码 / 题号，如：1000题 P45 #12", fontSize = 13.sp) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = coreInsight,
                    onValueChange = { coreInsight = it },
                    placeholder = { Text("一句核心突破思路（复查时一眼唤醒记忆）", fontSize = 13.sp) },
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(10.dp))
                KyanSpringPillButton(
                    text = "收入 ${selectedScenario.subject.displayName} 艾宾浩斯队列",
                    primary = true,
                    onClick = {
                        repository.addMistake(
                            subject = selectedScenario.subject,
                            bookRef = bookRef.ifBlank { "${selectedScenario.shortLabel} 拍照题" },
                            pageNo = "",
                            questionNo = "",
                            coreInsight = coreInsight,
                            mastery = MasteryLevel.FORGOT,
                            photoUri = pendingPhotoUri?.toString()
                        )
                        bookRef = ""
                        coreInsight = ""
                        pendingPhotoUri = null
                        Toast.makeText(context, "已入库错题队列（明天自动提醒一轮复查）", Toast.LENGTH_SHORT).show()
                    },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        // 3. Ebbinghaus Flashcard Review Deck
        item {
            Text(
                text = "全部错题队列（共 ${mistakes.size} 题 · 单手三档评分）",
                fontSize = 12.sp,
                color = colors.textTertiary,
                modifier = Modifier.padding(horizontal = 4.dp)
            )
        }

        items(mistakes, key = { it.id }) { card ->
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "${card.subject.displayName} · ${card.bookRef}",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.textPrimary
                    )
                    Text(
                        text = "下次 ${card.nextReviewDate}",
                        fontSize = 11.sp,
                        color = colors.textTertiary
                    )
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    text = card.coreInsight,
                    fontSize = 13.sp,
                    color = colors.textSecondary
                )
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    MasteryLevel.entries.forEach { lvl ->
                        KyanSpringPillButton(
                            text = lvl.label,
                            primary = lvl == MasteryLevel.MASTERED,
                            onClick = {
                                val updated = repository.gradeMistake(card.id, lvl)
                                if (updated != null) {
                                    Toast.makeText(
                                        context,
                                        "下次复查：${updated.nextReviewDate}（${updated.intervalDays} 天后）",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }
    }
}
