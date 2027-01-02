package com.kyanfocus.ui.components

import android.widget.Toast
import androidx.compose.foundation.background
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.domain.PastPaperCardsMobile
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.ui.theme.LocalKyanColors

/**
 * 20 Verified Cross-Subject Kaoyan Study Material Cards (Math 1 / Xidian 841 / English 1 / Politics)
 * with subject filter, instant search, flip-to-expand solutions, and 1-tap Ebbinghaus add.
 */
@Composable
fun StudyCardsMobileSection(
    repository: KyanRepository
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current

    var subjectFilter by remember { mutableStateOf<SubjectCode?>(null) }
    var query by remember { mutableStateOf("") }
    val expandedMap = remember { mutableStateMapOf<String, Boolean>() }

    val cards = remember(subjectFilter, query) {
        val q = query.trim().lowercase()
        PastPaperCardsMobile.STUDY_MATERIAL_CARDS.filter { c ->
            (subjectFilter == null || c.subject == subjectFilter) &&
                (q.isEmpty() || "${c.title} ${c.tag} ${c.front} ${c.back} ${c.pitfall}".lowercase().contains(q))
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // Filter Chips
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            val filters: List<Pair<SubjectCode?, String>> = listOf(
                null to "全部 (${PastPaperCardsMobile.STUDY_MATERIAL_CARDS.size})",
                SubjectCode.MATH1 to "数学一",
                SubjectCode.MECH841 to "841 机原",
                SubjectCode.ENGLISH1 to "英语一",
                SubjectCode.POLITICS to "政治"
            )
            filters.forEach { (code, label) ->
                val active = subjectFilter == code
                Text(
                    text = label,
                    fontSize = 12.sp,
                    fontWeight = if (active) FontWeight.Medium else FontWeight.Normal,
                    color = if (active) Color.White else colors.textSecondary,
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (active) colors.accentBlue else colors.fillControl)
                        .clickable {
                            KyanHaptics.tick(context)
                            subjectFilter = code
                        }
                        .padding(horizontal = 12.dp, vertical = 7.dp)
                )
            }
        }

        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            placeholder = { Text("搜公式 / 轮系 / 泰勒 / 会议", fontSize = 12.sp) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        cards.forEach { card ->
            val open = expandedMap[card.id] == true
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = card.tag,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.accentBlue,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(colors.accentBlue.copy(alpha = 0.10f))
                            .padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                    Text(
                        text = card.subject.displayName,
                        fontSize = 11.sp,
                        color = colors.textTertiary
                    )
                }

                Spacer(Modifier.height(6.dp))
                Text(
                    text = card.title,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = colors.textPrimary
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = card.front,
                    fontSize = 13.sp,
                    lineHeight = 19.sp,
                    color = colors.textSecondary
                )

                if (open) {
                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = card.back,
                        fontSize = 13.sp,
                        lineHeight = 20.sp,
                        color = colors.textPrimary,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(colors.fillControl)
                            .padding(10.dp)
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "避坑：${card.pitfall}",
                        fontSize = 12.sp,
                        color = colors.accentRed,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(colors.accentRed.copy(alpha = 0.08f))
                            .padding(horizontal = 10.dp, vertical = 7.dp)
                    )
                }

                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    KyanSpringPillButton(
                        text = if (open) "收起解析" else "展开步骤",
                        primary = !open,
                        onClick = {
                            KyanHaptics.tick(context)
                            expandedMap[card.id] = !open
                        },
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = "入艾宾浩斯",
                        primary = false,
                        onClick = {
                            KyanHaptics.gradeMastered(context)
                            repository.addMistake(
                                subject = card.subject,
                                bookRef = card.title,
                                pageNo = "",
                                questionNo = "",
                                coreInsight = "${card.back.replace("\n", " ")} ｜ 避坑：${card.pitfall}",
                                mastery = MasteryLevel.FORGOT
                            )
                            Toast.makeText(context, "已加入艾宾浩斯错题队列并同步电脑", Toast.LENGTH_SHORT).show()
                        }
                    )
                }
            }
        }
    }
}
