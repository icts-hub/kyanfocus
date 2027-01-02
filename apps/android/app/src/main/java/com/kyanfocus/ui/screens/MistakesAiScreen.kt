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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.ai.SharedTextKind
import com.kyanfocus.ai.WebAiBridge
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.domain.IncomingSharePayload
import com.kyanfocus.domain.KaoyanCalendar
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.domain.VocabPassagesMobile
import com.kyanfocus.ui.components.ArticleVocabSection
import com.kyanfocus.ui.components.KyanGroupedCard
import com.kyanfocus.ui.components.KyanHaptics
import com.kyanfocus.ui.components.KyanSpringPillButton
import com.kyanfocus.ui.components.StudyCardsMobileSection
import com.kyanfocus.ui.theme.LocalKyanColors

/**
 * Mobile Mistakes & Zero-Cost Web Flagship AI Camera / System Share (`ACTION_SEND` + `ACTION_PROCESS_TEXT`) Screen.
 */
@Composable
fun MistakesAiScreen(
    repository: KyanRepository,
    incomingShare: IncomingSharePayload?,
    onConsumedIncomingShare: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val mistakes by repository.mistakes.collectAsState()
    val settings by repository.settings.collectAsState()
    val contextVocab by repository.contextVocabCards.collectAsState()

    var activeShare by remember { mutableStateOf<IncomingSharePayload?>(null) }
    var pendingPhotoUri by remember { mutableStateOf<Uri?>(null) }
    var tempCameraUri by remember { mutableStateOf<Uri?>(null) }
    var selectedScenario by remember { mutableStateOf(KaoyanCalendar.AI_SCENARIOS.first()) }
    var bookRef by remember { mutableStateOf("") }
    var coreInsight by remember { mutableStateOf("") }
    var subMode by remember { mutableStateOf("mistakes") } // "mistakes" | "article" | "cards"

    LaunchedEffect(incomingShare) {
        if (incomingShare != null) {
            activeShare = incomingShare
            subMode = "mistakes"
            if (incomingShare.imageUri != null) {
                pendingPhotoUri = incomingShare.imageUri
            }
            if (!incomingShare.text.isNullOrBlank()) {
                coreInsight = incomingShare.text
                val analysis = WebAiBridge.analyzeSharedText(incomingShare.text)
                if (analysis.kind == SharedTextKind.ENGLISH_WORD || analysis.kind == SharedTextKind.ENGLISH_SENTENCE) {
                    val engScenario = KaoyanCalendar.AI_SCENARIOS.firstOrNull { it.id == "english1_sentence" }
                    if (engScenario != null) selectedScenario = engScenario
                }
            }
            if (bookRef.isBlank()) {
                bookRef = incomingShare.subjectTitle
                    ?: incomingShare.sourceAppLabel?.let { "$it · 摘录" }
                    ?: "系统分享摘录"
            }
            onConsumedIncomingShare()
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
            pendingPhotoUri = WebAiBridge.persistIncomingImage(context, uri)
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
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = when (subMode) {
                        "article" -> "真题阅读"
                        "cards" -> "资料卡片"
                        else -> "错题与 AI"
                    },
                    style = MaterialTheme.typography.headlineLarge,
                    color = colors.textPrimary
                )
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(colors.fillControl)
                        .padding(3.dp),
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    listOf("mistakes" to "错题", "article" to "阅读", "cards" to "资料卡").forEach { (key, lbl) ->
                        val active = subMode == key
                        Text(
                            text = lbl,
                            fontSize = 12.sp,
                            fontWeight = if (active) FontWeight.Medium else FontWeight.Normal,
                            color = if (active) colors.textPrimary else colors.textSecondary,
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (active) colors.bgCard else androidx.compose.ui.graphics.Color.Transparent)
                                .clickable {
                                    KyanHaptics.tick(context)
                                    subMode = key
                                }
                                .padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                }
            }
        }

        if (subMode == "article") {
            item {
                ArticleVocabSection(repository = repository)
            }
        } else if (subMode == "cards") {
            item {
                StudyCardsMobileSection(repository = repository)
            }
        } else {
            // 0. Smart System Share Triage Card (欧路词典 / 微信读书 / WPS / 图库 / 划词直通)
            val share = activeShare
            if (share != null) {
                item(key = "incoming-share-triage") {
                    val analysis = remember(share.text) {
                        share.text?.let { WebAiBridge.analyzeSharedText(it) }
                    }
                    KyanGroupedCard(padding = PaddingValues(16.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "来自 ${share.sourceAppLabel ?: "系统分享"}",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = colors.accentBlue
                            )
                            Text(
                                text = "清除",
                                fontSize = 12.sp,
                                color = colors.textTertiary,
                                modifier = Modifier.clickable {
                                    KyanHaptics.tick(context)
                                    activeShare = null
                                }
                            )
                        }

                        if (!share.text.isNullOrBlank()) {
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = share.text,
                                fontSize = 13.sp,
                                color = colors.textPrimary,
                                maxLines = 4,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        if (share.imageUri != null) {
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "题目图片已本地保存，可直接发 AI 或入错题本",
                                fontSize = 12.sp,
                                color = colors.textSecondary
                            )
                        }

                        Spacer(Modifier.height(12.dp))

                        if (analysis != null && analysis.kind == SharedTextKind.ENGLISH_WORD) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                KyanSpringPillButton(
                                    text = "收入生词卡 · ${analysis.primaryWord}",
                                    primary = true,
                                    onClick = {
                                        KyanHaptics.taskComplete(context)
                                        repository.gradeVocabWord(
                                            word = analysis.primaryWord,
                                            familiarMeaning = share.sourceAppLabel ?: "外部划词",
                                            examMeaning = analysis.extractedMeaning.ifBlank { "待补充考研语境义" },
                                            example = share.subjectTitle ?: share.text.orEmpty(),
                                            logicTip = "来自 ${share.sourceAppLabel ?: "系统分享"}",
                                            mastery = MasteryLevel.FORGOT
                                        )
                                        activeShare = null
                                        Toast.makeText(
                                            context,
                                            "「${analysis.primaryWord}」已入艾宾浩斯生词队列并同步电脑端",
                                            Toast.LENGTH_SHORT
                                        ).show()
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                                KyanSpringPillButton(
                                    text = "AI 查僻义",
                                    primary = false,
                                    onClick = {
                                        val engSc = KaoyanCalendar.AI_SCENARIOS.firstOrNull { it.id == "english1_sentence" }
                                            ?: selectedScenario
                                        WebAiBridge.launchWebAiWithTextPrompt(
                                            context = context,
                                            webAiUrl = settings.webAiUrl,
                                            scenario = engSc,
                                            sharedText = analysis.cleanText,
                                            customInstruction = "我正在备考考研英语一。请给出该词的【考研高频熟词僻义】、2 组真题常见搭配以及 1 句 20 词以内的学术例句（附中文），不要啰嗦。"
                                        )
                                        Toast.makeText(context, "已复制查词提示并打开网页 AI", Toast.LENGTH_SHORT).show()
                                    }
                                )
                            }
                        } else if (analysis != null && analysis.kind == SharedTextKind.ENGLISH_SENTENCE) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                KyanSpringPillButton(
                                    text = "AI 精析长难句",
                                    primary = true,
                                    onClick = {
                                        val engSc = KaoyanCalendar.AI_SCENARIOS.firstOrNull { it.id == "english1_sentence" }
                                            ?: selectedScenario
                                        WebAiBridge.launchWebAiWithTextPrompt(
                                            context = context,
                                            webAiUrl = settings.webAiUrl,
                                            scenario = engSc,
                                            sharedText = analysis.cleanText
                                        )
                                        Toast.makeText(context, "已打包长难句与提示词，直接粘贴发送", Toast.LENGTH_SHORT).show()
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                                KyanSpringPillButton(
                                    text = "导入以文记词",
                                    primary = false,
                                    onClick = {
                                        val titled = if (!share.subjectTitle.isNullOrBlank()) {
                                            "${share.subjectTitle}\n\n${analysis.cleanText}"
                                        } else {
                                            analysis.cleanText
                                        }
                                        val parsed = VocabPassagesMobile.parseImportedPassage(titled, contextVocab)
                                        if (parsed != null) {
                                            KyanHaptics.taskComplete(context)
                                            repository.addCustomPassage(
                                                parsed.copy(
                                                    zhTitle = share.subjectTitle?.take(18) ?: "分享语境精读",
                                                    topic = share.sourceAppLabel ?: "系统分享"
                                                )
                                            )
                                            activeShare = null
                                            subMode = "article"
                                            Toast.makeText(context, "已导入「以文记词」并同步电脑端", Toast.LENGTH_SHORT).show()
                                        }
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        } else if (share.imageUri != null) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                val mathSc = KaoyanCalendar.AI_SCENARIOS.first()
                                val mechSc = KaoyanCalendar.AI_SCENARIOS.getOrElse(1) { mathSc }
                                KyanSpringPillButton(
                                    text = "数一 AI",
                                    primary = true,
                                    onClick = {
                                        selectedScenario = mathSc
                                        WebAiBridge.sharePhotoDirectlyToApp(context, share.imageUri, mathSc)
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                                KyanSpringPillButton(
                                    text = "841 拆解",
                                    primary = false,
                                    onClick = {
                                        selectedScenario = mechSc
                                        WebAiBridge.sharePhotoDirectlyToApp(context, share.imageUri, mechSc)
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                                KyanSpringPillButton(
                                    text = "一键收错题",
                                    primary = false,
                                    onClick = {
                                        KyanHaptics.taskComplete(context)
                                        repository.addMistake(
                                            subject = selectedScenario.subject,
                                            bookRef = bookRef.ifBlank { "${share.sourceAppLabel ?: "分享"} 题目图" },
                                            pageNo = "",
                                            questionNo = "",
                                            coreInsight = coreInsight.ifBlank { "待整理核心思路" },
                                            mastery = MasteryLevel.FORGOT,
                                            photoUri = share.imageUri.toString()
                                        )
                                        activeShare = null
                                        pendingPhotoUri = null
                                        bookRef = ""
                                        coreInsight = ""
                                        Toast.makeText(context, "已收录带图错题并同步电脑端", Toast.LENGTH_SHORT).show()
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        } else if (analysis != null && analysis.cleanText.isNotBlank()) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                KyanSpringPillButton(
                                    text = "网页 AI 拆解",
                                    primary = true,
                                    onClick = {
                                        WebAiBridge.launchWebAiWithTextPrompt(
                                            context = context,
                                            webAiUrl = settings.webAiUrl,
                                            scenario = selectedScenario,
                                            sharedText = analysis.cleanText
                                        )
                                        Toast.makeText(context, "已打包内容与提示词并打开网页 AI", Toast.LENGTH_SHORT).show()
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                                KyanSpringPillButton(
                                    text = "直接收为错题",
                                    primary = false,
                                    onClick = {
                                        KyanHaptics.taskComplete(context)
                                        repository.addMistake(
                                            subject = selectedScenario.subject,
                                            bookRef = bookRef.ifBlank { "${share.sourceAppLabel ?: "分享"} 摘录" },
                                            pageNo = "",
                                            questionNo = "",
                                            coreInsight = analysis.cleanText,
                                            mastery = MasteryLevel.FORGOT,
                                            photoUri = null
                                        )
                                        activeShare = null
                                        bookRef = ""
                                        coreInsight = ""
                                        Toast.makeText(context, "已收入错题队列", Toast.LENGTH_SHORT).show()
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }
            }

            // 1. Zero-Cost Web AI Photo / System Share Bridge Card
            item {
                KyanGroupedCard(padding = PaddingValues(16.dp)) {
                    Text(
                        text = "拍照答疑",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = colors.textPrimary
                    )
                    if (pendingPhotoUri != null) {
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "已载入图片",
                            fontSize = 12.sp,
                            color = colors.accentBlue
                        )
                    }

                    Spacer(Modifier.height(12.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        KyanSpringPillButton(
                            text = "拍题目",
                            primary = true,
                            onClick = {
                                val uri = WebAiBridge.createCameraPhotoUri(context)
                                tempCameraUri = uri
                                cameraLauncher.launch(uri)
                            },
                            modifier = Modifier.weight(1f)
                        )
                        KyanSpringPillButton(
                            text = "拍草稿纠错",
                            primary = false,
                            onClick = {
                                val audit = KaoyanCalendar.AI_SCENARIOS.firstOrNull { it.id == "handwriting_audit" }
                                if (audit != null) selectedScenario = audit
                                val uri = WebAiBridge.createCameraPhotoUri(context)
                                tempCameraUri = uri
                                cameraLauncher.launch(uri)
                            },
                            modifier = Modifier.weight(1f)
                        )
                        KyanSpringPillButton(
                            text = "相册",
                            primary = false,
                            onClick = { galleryLauncher.launch("image/*") }
                        )
                    }

                    Spacer(Modifier.height(12.dp))

                    // Preset Scenarios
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
                                if (pendingPhotoUri == null && coreInsight.isNotBlank()) {
                                    WebAiBridge.launchWebAiWithTextPrompt(
                                        context = context,
                                        webAiUrl = settings.webAiUrl,
                                        scenario = selectedScenario,
                                        sharedText = coreInsight
                                    )
                                } else {
                                    WebAiBridge.launchWebAiWithBridge(
                                        context = context,
                                        webAiUrl = settings.webAiUrl,
                                        scenario = selectedScenario,
                                        imageUri = pendingPhotoUri
                                    )
                                }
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
                        text = "收录错题",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = colors.textPrimary
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = bookRef,
                        onValueChange = { bookRef = it },
                        placeholder = { Text("书名 / 页码 / 题号", fontSize = 13.sp) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = coreInsight,
                        onValueChange = { coreInsight = it },
                        placeholder = { Text("核心思路", fontSize = 13.sp) },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(10.dp))
                    KyanSpringPillButton(
                        text = "保存错题",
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
                            activeShare = null
                            Toast.makeText(context, "已入库错题队列（明天自动提醒一轮复查）", Toast.LENGTH_SHORT).show()
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }

            // 3. Ebbinghaus Flashcard Review Deck
            item {
                Text(
                    text = "错题 · ${mistakes.size}",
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
}
