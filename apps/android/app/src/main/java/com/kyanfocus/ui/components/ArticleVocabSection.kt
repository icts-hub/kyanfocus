package com.kyanfocus.ui.components

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.domain.MobileVocabPassage
import com.kyanfocus.domain.PassageTargetWord
import com.kyanfocus.domain.PastPaperCardsMobile
import com.kyanfocus.domain.RealEnglish1ReadingMobile
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.domain.VocabPassagesMobile
import com.kyanfocus.ui.theme.LocalKyanColors

private data class MobileInspectedWord(
    val word: String,
    val familiarMeaning: String,
    val examMeaning: String,
    val collocation: String,
    val sentence: String
)

/**
 * Interactive Contextual Article-Driven Vocabulary Reader (以文记词 · 语境精读) for Android / Meizu 21:
 * - Renders 6 verified Kaoyan English-1 passages + PC/AI-synced custom passages.
 * - Target words & user vocab words appear underlined in Apple Blue; tapping any word reveals
 *   its exam meaning + sentence and logs 忘记/模糊/掌握 straight into Ebbinghaus + GitHub Sync.
 * - 1-tap ¥0 Web AI passage generator + instant JSON/plain-text paste importer.
 */
@Composable
fun ArticleVocabSection(
    repository: KyanRepository
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val settings by repository.settings.collectAsState()
    val vocabCards by repository.contextVocabCards.collectAsState()
    val customPassages by repository.customPassages.collectAsState()
    val completedDates by repository.completedPassageDates.collectAsState()

    val allPassages = remember(customPassages) {
        customPassages + VocabPassagesMobile.BUILTIN_PASSAGES
    }

    var readingSource by remember { mutableStateOf("past") } // "past" (8 real 2019-2025) | "custom" (6+ vocab passages)
    var activePastId by remember { mutableStateOf(PastPaperCardsMobile.REAL_ENGLISH1_READINGS.first().id) }
    var pastShowTranslation by remember { mutableStateOf(false) }
    var pastShowLongSent by remember { mutableStateOf(false) }
    var pastInspected by remember { mutableStateOf<MobileInspectedWord?>(null) }
    val pastAnswers = remember { androidx.compose.runtime.mutableStateMapOf<String, Int>() }

    var activeId by remember(allPassages) { mutableStateOf(allPassages.firstOrNull()?.id ?: "") }
    var showTranslation by remember { mutableStateOf(false) }
    var inspected by remember { mutableStateOf<MobileInspectedWord?>(null) }
    var selectedOption by remember { mutableStateOf<Int?>(null) }
    var showImportBox by remember { mutableStateOf(false) }
    var importRaw by remember { mutableStateOf("") }

    val passage: MobileVocabPassage =
        allPassages.firstOrNull { it.id == activeId } ?: VocabPassagesMobile.BUILTIN_PASSAGES.first()
    val isDone = completedDates.containsKey(passage.id)

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // Mode Toggle: 2019-2025 Real Past Readings vs Contextual Vocab Passages
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            KyanSpringPillButton(
                text = "真题阅读 (8篇)",
                primary = readingSource == "past",
                onClick = { readingSource = "past" },
                modifier = Modifier.weight(1f)
            )
            KyanSpringPillButton(
                text = "精编短文 & AI",
                primary = readingSource == "custom",
                onClick = { readingSource = "custom" },
                modifier = Modifier.weight(1f)
            )
        }

        if (readingSource == "past") {
            val paper: RealEnglish1ReadingMobile =
                PastPaperCardsMobile.REAL_ENGLISH1_READINGS.firstOrNull { it.id == activePastId }
                    ?: PastPaperCardsMobile.REAL_ENGLISH1_READINGS.first()
            val pastDone = completedDates.containsKey(paper.id)

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                PastPaperCardsMobile.REAL_ENGLISH1_READINGS.forEach { r ->
                    val active = r.id == paper.id
                    val done = completedDates.containsKey(r.id)
                    Text(
                        text = if (done) "✓ ${r.paperLabel}" else r.paperLabel,
                        fontSize = 12.sp,
                        fontWeight = if (active) FontWeight.Medium else FontWeight.Normal,
                        color = if (active) Color.White else colors.textSecondary,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (active) colors.accentBlue else colors.fillControl)
                            .clickable {
                                KyanHaptics.tick(context)
                                activePastId = r.id
                                pastShowTranslation = false
                                pastShowLongSent = false
                                pastInspected = null
                            }
                            .padding(horizontal = 12.dp, vertical = 7.dp)
                    )
                }
            }

            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${paper.paperLabel} · ${paper.topic}",
                        fontSize = 11.sp,
                        color = colors.accentBlue,
                        fontWeight = FontWeight.Medium
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(
                            text = if (pastShowLongSent) "收长难句" else "长难句",
                            fontSize = 12.sp,
                            color = colors.accentBlue,
                            modifier = Modifier.clickable { pastShowLongSent = !pastShowLongSent }
                        )
                        Text(
                            text = if (pastShowTranslation) "隐译文" else "译文",
                            fontSize = 12.sp,
                            color = colors.accentBlue,
                            modifier = Modifier.clickable { pastShowTranslation = !pastShowTranslation }
                        )
                    }
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    text = paper.title,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = colors.textPrimary
                )
                Spacer(Modifier.height(10.dp))

                val pastTargetLookup = remember(paper.id) {
                    buildMap<String, PassageTargetWord> {
                        paper.targetWords.forEach { tw ->
                            VocabPassagesMobile.stemVariants(tw.word).forEach { v -> putIfAbsent(v, tw) }
                        }
                    }
                }
                val wordRx = remember { Regex("[A-Za-z]+(?:-[A-Za-z]+)?|[^A-Za-z]+") }

                paper.paragraphs.forEachIndexed { pIdx, para ->
                    val ann = remember(para, pastTargetLookup, colors.accentBlue) {
                        buildAnnotatedString {
                            wordRx.findAll(para).forEach { m ->
                                val tok = m.value
                                val low = tok.lowercase()
                                val hit = if (tok.first().isLetter()) pastTargetLookup[low] else null
                                if (hit != null) {
                                    withLink(
                                        LinkAnnotation.Clickable(
                                            tag = low,
                                            styles = TextLinkStyles(
                                                style = SpanStyle(
                                                    color = colors.accentBlue,
                                                    fontWeight = FontWeight.Medium,
                                                    textDecoration = TextDecoration.Underline
                                                )
                                            )
                                        ) {
                                            KyanHaptics.tick(context)
                                            pastInspected = MobileInspectedWord(
                                                word = hit.word,
                                                familiarMeaning = hit.familiarMeaning,
                                                examMeaning = hit.examMeaning,
                                                collocation = hit.collocation,
                                                sentence = VocabPassagesMobile.extractSentenceForWord(para, tok)
                                            )
                                        }
                                    ) { append(tok) }
                                } else append(tok)
                            }
                        }
                    }
                    Text(text = ann, fontSize = 15.sp, lineHeight = 24.sp, color = colors.textPrimary)
                    if (pastShowTranslation && pIdx < paper.zhTranslation.size) {
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = paper.zhTranslation[pIdx],
                            fontSize = 12.sp,
                            lineHeight = 19.sp,
                            color = colors.textSecondary,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(colors.fillControl)
                                .padding(10.dp)
                        )
                    }
                    if (pIdx < paper.paragraphs.lastIndex) Spacer(Modifier.height(8.dp))
                }

                val pw = pastInspected
                if (pw != null) {
                    Spacer(Modifier.height(10.dp))
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(colors.accentBlue.copy(alpha = 0.08f))
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = "${pw.word} · ${pw.examMeaning}",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = colors.accentBlue
                        )
                        Text(
                            text = "常见：${pw.familiarMeaning}${if (pw.collocation.isNotBlank()) " · ${pw.collocation}" else ""}",
                            fontSize = 12.sp,
                            color = colors.textSecondary
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            MasteryLevel.entries.forEach { lvl ->
                                KyanSpringPillButton(
                                    text = lvl.label,
                                    primary = lvl == MasteryLevel.MASTERED,
                                    onClick = {
                                        if (lvl == MasteryLevel.MASTERED) KyanHaptics.gradeMastered(context)
                                        else if (lvl == MasteryLevel.FORGOT) KyanHaptics.gradeForgot(context)
                                        repository.gradeVocabWord(
                                            word = pw.word,
                                            familiarMeaning = pw.familiarMeaning,
                                            examMeaning = pw.examMeaning,
                                            example = pw.sentence,
                                            logicTip = "${paper.paperLabel} · ${pw.collocation}",
                                            mastery = lvl
                                        )
                                        Toast.makeText(context, "「${pw.word}」已同步词库", Toast.LENGTH_SHORT).show()
                                        pastInspected = null
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }

                if (pastShowLongSent && paper.longSentences.isNotEmpty()) {
                    Spacer(Modifier.height(10.dp))
                    paper.longSentences.forEach { ls ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(colors.fillControl)
                                .padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(ls.sentence, fontSize = 12.sp, fontWeight = FontWeight.Medium, color = colors.textPrimary)
                            Text(ls.structure, fontSize = 11.sp, color = colors.accentBlue)
                            Text(ls.translation, fontSize = 12.sp, color = colors.textSecondary)
                        }
                    }
                }

                Spacer(Modifier.height(12.dp))
                KyanHairline()
                Spacer(Modifier.height(10.dp))

                paper.questions.forEach { q ->
                    val qKey = "${paper.id}-${q.no}"
                    val picked = pastAnswers[qKey]
                    val answered = picked != null
                    Text(
                        text = "Q${q.no}. ${q.stem}",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.textPrimary
                    )
                    Spacer(Modifier.height(6.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        q.options.forEachIndexed { idx, opt ->
                            val isCorrect = idx == q.correctIndex
                            val isPicked = picked == idx
                            val bg = when {
                                answered && isCorrect -> colors.accentBlue.copy(alpha = 0.13f)
                                isPicked && !isCorrect -> colors.accentRed.copy(alpha = 0.12f)
                                else -> colors.fillControl
                            }
                            val fg = when {
                                answered && isCorrect -> colors.accentBlue
                                isPicked && !isCorrect -> colors.accentRed
                                else -> colors.textSecondary
                            }
                            Text(
                                text = "[${'A' + idx}] $opt",
                                fontSize = 12.sp,
                                color = fg,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(bg)
                                    .clickable {
                                        KyanHaptics.tick(context)
                                        pastAnswers[qKey] = idx
                                    }
                                    .padding(horizontal = 10.dp, vertical = 8.dp)
                            )
                        }
                    }
                    if (answered) {
                        Spacer(Modifier.height(4.dp))
                        Text(q.explanation, fontSize = 12.sp, color = colors.textSecondary)
                        if (picked != q.correctIndex) {
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "+ 收录此错题到艾宾浩斯队列",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium,
                                color = colors.accentRed,
                                modifier = Modifier.clickable {
                                    repository.addMistake(
                                        subject = SubjectCode.ENGLISH1,
                                        bookRef = "${paper.paperLabel} Q${q.no}",
                                        pageNo = "",
                                        questionNo = q.no.toString(),
                                        coreInsight = "${q.stem} → [${'A' + q.correctIndex}] ${q.options[q.correctIndex]}。${q.explanation}",
                                        mastery = MasteryLevel.FORGOT
                                    )
                                    Toast.makeText(context, "已收入错题并同步电脑", Toast.LENGTH_SHORT).show()
                                }
                            )
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                }

                KyanSpringPillButton(
                    text = if (pastDone) "二刷打卡 (+${paper.estimatedMinutes}m)" else "真题精读打卡 (+${paper.estimatedMinutes}m)",
                    primary = true,
                    onClick = {
                        KyanHaptics.taskComplete(context)
                        repository.completeVocabPassage(
                            MobileVocabPassage(
                                id = paper.id,
                                title = paper.title,
                                zhTitle = paper.zhTitle,
                                topic = paper.topic,
                                estimatedMinutes = paper.estimatedMinutes,
                                targetWords = paper.targetWords,
                                paragraphs = paper.paragraphs,
                                zhTranslation = paper.zhTranslation
                            )
                        )
                        Toast.makeText(context, "已完成真题精读打卡并同步电脑", Toast.LENGTH_SHORT).show()
                    },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        } else {
        // 1. Passage Selector Pills + ¥0 AI Generator / Importer
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            allPassages.forEach { p ->
                val active = p.id == passage.id
                val done = completedDates.containsKey(p.id)
                Text(
                    text = if (done) "✓ ${p.zhTitle}" else p.zhTitle,
                    fontSize = 12.sp,
                    fontWeight = if (active) FontWeight.Medium else FontWeight.Normal,
                    color = if (active) Color.White else colors.textSecondary,
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (active) colors.accentBlue else colors.fillControl)
                        .clickable {
                            KyanHaptics.tick(context)
                            activeId = p.id
                            showTranslation = false
                            inspected = null
                            selectedOption = null
                        }
                        .padding(horizontal = 12.dp, vertical = 7.dp)
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            KyanSpringPillButton(
                text = "AI 生成待背词短文",
                primary = false,
                onClick = {
                    val weak = vocabCards.filter { it.mastery != MasteryLevel.MASTERED }.ifEmpty { vocabCards }
                    val prompt = VocabPassagesMobile.buildAiPassagePrompt(weak)
                    val cb = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    cb.setPrimaryClip(ClipData.newPlainText("KyanFocus 以文记词 Prompt", prompt))
                    val targetUrl = settings.webAiUrl.trim().ifBlank { "https://gemini.google.com/app" }
                    runCatching {
                        context.startActivity(
                            Intent(Intent.ACTION_VIEW, Uri.parse(targetUrl)).apply {
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                        )
                    }
                    Toast.makeText(context, "已复制短文 Prompt 并打开网页 AI，生成后点「导入文章」", Toast.LENGTH_LONG).show()
                },
                modifier = Modifier.weight(1f)
            )
            KyanSpringPillButton(
                text = if (showImportBox) "收起导入" else "导入文章",
                primary = showImportBox,
                onClick = { showImportBox = !showImportBox }
            )
        }

        if (showImportBox) {
            KyanGroupedCard(padding = PaddingValues(14.dp)) {
                OutlinedTextField(
                    value = importRaw,
                    onValueChange = { importRaw = it },
                    placeholder = { Text("粘贴 AI 返回 JSON 或外刊英文短文", fontSize = 12.sp) },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                KyanSpringPillButton(
                    text = "解析并同步双端",
                    primary = true,
                    onClick = {
                        val parsed = VocabPassagesMobile.parseImportedPassage(importRaw, vocabCards)
                        if (parsed == null) {
                            Toast.makeText(context, "未能识别有效英文段落", Toast.LENGTH_SHORT).show()
                        } else {
                            repository.addCustomPassage(parsed)
                            activeId = parsed.id
                            importRaw = ""
                            showImportBox = false
                            showTranslation = false
                            inspected = null
                            selectedOption = null
                            Toast.makeText(context, "已导入「${parsed.zhTitle}」并自动同步至电脑", Toast.LENGTH_SHORT).show()
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        // 2. Editorial Reading Card with Tappable Highlighted Words
        KyanGroupedCard(padding = PaddingValues(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${passage.topic} · ${passage.targetWords.size} 词 · ${passage.estimatedMinutes}m",
                    fontSize = 11.sp,
                    color = colors.textTertiary
                )
                if (passage.zhTranslation.isNotEmpty()) {
                    Text(
                        text = if (showTranslation) "隐藏译文" else "对照译文",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.accentBlue,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .clickable {
                                KyanHaptics.tick(context)
                                showTranslation = !showTranslation
                            }
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
            }

            Spacer(Modifier.height(6.dp))
            Text(
                text = passage.title,
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                color = colors.textPrimary
            )
            Spacer(Modifier.height(10.dp))

            // Build lookup maps for inflections
            val targetLookup = remember(passage.id, passage.targetWords) {
                buildMap<String, PassageTargetWord> {
                    passage.targetWords.forEach { tw ->
                        VocabPassagesMobile.stemVariants(tw.word).forEach { v -> putIfAbsent(v, tw) }
                    }
                }
            }
            val userLookup = remember(vocabCards) {
                buildMap {
                    vocabCards.forEach { uv ->
                        VocabPassagesMobile.stemVariants(uv.word).forEach { v -> putIfAbsent(v, uv) }
                    }
                }
            }

            val wordRegex = remember { Regex("[A-Za-z]+(?:-[A-Za-z]+)?|[^A-Za-z]+") }

            passage.paragraphs.forEachIndexed { pIdx, para ->
                val annotated = remember(para, targetLookup, userLookup, colors.accentBlue) {
                    buildAnnotatedString {
                        wordRegex.findAll(para).forEach { m ->
                            val token = m.value
                            val lower = token.lowercase()
                            val hitTarget = if (token.first().isLetter()) targetLookup[lower] else null
                            val hitUser = if (token.first().isLetter()) userLookup[lower] else null

                            if (hitTarget != null || hitUser != null) {
                                withLink(
                                    LinkAnnotation.Clickable(
                                        tag = lower,
                                        styles = TextLinkStyles(
                                            style = SpanStyle(
                                                color = colors.accentBlue,
                                                fontWeight = FontWeight.Medium,
                                                textDecoration = TextDecoration.Underline
                                            )
                                        )
                                    ) {
                                        KyanHaptics.tick(context)
                                        val sent = VocabPassagesMobile.extractSentenceForWord(para, token)
                                        inspected = if (hitTarget != null) {
                                            MobileInspectedWord(
                                                word = hitTarget.word,
                                                familiarMeaning = hitTarget.familiarMeaning,
                                                examMeaning = hitTarget.examMeaning,
                                                collocation = hitTarget.collocation,
                                                sentence = sent
                                            )
                                        } else {
                                            MobileInspectedWord(
                                                word = hitUser!!.word,
                                                familiarMeaning = hitUser.familiarMeaning,
                                                examMeaning = hitUser.examMeaning,
                                                collocation = hitUser.logicTip,
                                                sentence = sent
                                            )
                                        }
                                    }
                                ) {
                                    append(token)
                                }
                            } else {
                                append(token)
                            }
                        }
                    }
                }

                Text(
                    text = annotated,
                    fontSize = 15.sp,
                    lineHeight = 25.sp,
                    color = colors.textPrimary
                )

                if (showTranslation && pIdx < passage.zhTranslation.size) {
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = passage.zhTranslation[pIdx],
                        fontSize = 13.sp,
                        lineHeight = 20.sp,
                        color = colors.textSecondary,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(colors.fillControl)
                            .padding(10.dp)
                    )
                }

                if (pIdx < passage.paragraphs.lastIndex) {
                    Spacer(Modifier.height(10.dp))
                }
            }

            // Inline Word Definition & Ebbinghaus Grading Card
            val currentWord = inspected
            if (currentWord != null) {
                Spacer(Modifier.height(12.dp))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(colors.accentBlue.copy(alpha = 0.08f))
                        .border(0.5.dp, colors.accentBlue.copy(alpha = 0.25f), RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${currentWord.word} · ${currentWord.examMeaning}",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = colors.accentBlue,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            text = "收起",
                            fontSize = 11.sp,
                            color = colors.textTertiary,
                            modifier = Modifier.clickable { inspected = null }
                        )
                    }
                    if (currentWord.familiarMeaning.isNotBlank()) {
                        Text(
                            text = "常见义：${currentWord.familiarMeaning}${if (currentWord.collocation.isNotBlank()) " · ${currentWord.collocation}" else ""}",
                            fontSize = 12.sp,
                            color = colors.textSecondary
                        )
                    }
                    Text(
                        text = "“${currentWord.sentence}”",
                        fontSize = 12.sp,
                        fontStyle = FontStyle.Italic,
                        color = colors.textSecondary
                    )
                    Spacer(Modifier.height(2.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        MasteryLevel.entries.forEach { lvl ->
                            KyanSpringPillButton(
                                text = lvl.label,
                                primary = lvl == MasteryLevel.MASTERED,
                                onClick = {
                                    if (lvl == MasteryLevel.MASTERED) KyanHaptics.gradeMastered(context)
                                    else if (lvl == MasteryLevel.FORGOT) KyanHaptics.gradeForgot(context)
                                    repository.gradeVocabWord(
                                        word = currentWord.word,
                                        familiarMeaning = currentWord.familiarMeaning,
                                        examMeaning = currentWord.examMeaning,
                                        example = currentWord.sentence,
                                        logicTip = currentWord.collocation,
                                        mastery = lvl
                                    )
                                    Toast.makeText(context, "「${currentWord.word}」已更新艾宾浩斯进度", Toast.LENGTH_SHORT).show()
                                    inspected = null
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }

            // 1 Kaoyan Comprehension Check Question
            val q = passage.checkQuestion
            if (q != null) {
                Spacer(Modifier.height(14.dp))
                KyanHairline()
                Spacer(Modifier.height(12.dp))
                Text(
                    text = "语境检验：${q.stem}",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                    color = colors.textPrimary
                )
                Spacer(Modifier.height(8.dp))
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    q.options.forEachIndexed { i, opt ->
                        val answered = selectedOption != null
                        val isCorrect = i == q.correctIndex
                        val picked = selectedOption == i
                        val bg = when {
                            answered && isCorrect -> colors.accentBlue.copy(alpha = 0.13f)
                            picked && !isCorrect -> colors.accentRed.copy(alpha = 0.12f)
                            else -> colors.fillControl
                        }
                        val fg = when {
                            answered && isCorrect -> colors.accentBlue
                            picked && !isCorrect -> colors.accentRed
                            else -> colors.textSecondary
                        }
                        Text(
                            text = "${('A' + i)}. $opt",
                            fontSize = 12.sp,
                            color = fg,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(bg)
                                .clickable {
                                    KyanHaptics.tick(context)
                                    selectedOption = i
                                }
                                .padding(horizontal = 12.dp, vertical = 9.dp)
                        )
                    }
                }
                if (selectedOption != null && q.explanation.isNotBlank()) {
                    Spacer(Modifier.height(6.dp))
                    Text(text = q.explanation, fontSize = 12.sp, color = colors.textSecondary)
                }
            }

            Spacer(Modifier.height(14.dp))
            KyanSpringPillButton(
                text = if (isDone) "再次精读打卡 (+${passage.estimatedMinutes}m)" else "读完打卡 · 英语一 +${passage.estimatedMinutes}m",
                primary = true,
                onClick = {
                    KyanHaptics.taskComplete(context)
                    repository.completeVocabPassage(passage)
                    Toast.makeText(context, "已完成精读打卡并自动同步至电脑", Toast.LENGTH_SHORT).show()
                },
                modifier = Modifier.fillMaxWidth()
            )
        }
        }
    }
}
