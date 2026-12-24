package com.kyanfocus.ui.sheets

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.data.GitHubSyncClient
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.domain.PlanImportResult
import com.kyanfocus.domain.PlanImporter
import com.kyanfocus.ui.components.KyanHaptics
import com.kyanfocus.ui.components.KyanSpringPillButton
import com.kyanfocus.ui.theme.LocalKyanColors

/**
 * Apple HIG Bottom Sheet for Multi-Major Template Switching, JSON/Markdown/CSV Plan Import,
 * and Portable JSON Export (synced automatically to Windows Desktop via Supabase Realtime).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlanImportSheet(
    repository: KyanRepository,
    gitHubSyncClient: GitHubSyncClient,
    onDismiss: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val activePlan by repository.activePlan.collectAsState()
    val settings by repository.settings.collectAsState()
    val tasks by repository.tasks.collectAsState()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var tabIndex by remember { mutableIntStateOf(0) }
    var rawText by remember { mutableStateOf("") }
    var staticUrl by remember(settings.subscribedPlanUrl) { mutableStateOf(settings.subscribedPlanUrl) }
    var fetchingUrl by remember { mutableStateOf(false) }
    val preview = remember(rawText) {
        if (rawText.isBlank()) null else PlanImporter.parseImportedPlan(rawText)
    }

    val filePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            runCatching {
                context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
            }.getOrNull()?.let { content ->
                rawText = content
                tabIndex = 1
                KyanHaptics.click(context)
            }
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = colors.bgElevated
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "导入或切换备考计划",
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                color = colors.textPrimary
            )
            Text(
                text = "支持静态 URL 订阅（GitHub Pages/Raw）、JSON/Markdown/CSV 导入与双端同步",
                fontSize = 12.sp,
                color = colors.textTertiary
            )

            // Segmented Switch
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(999.dp))
                    .background(colors.fillControl)
                    .padding(3.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                listOf("专业模板", "导入计划 / 导出").forEachIndexed { idx, label ->
                    val active = tabIndex == idx
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (active) colors.bgCard else colors.bgCard.copy(alpha = 0f))
                            .clickable {
                                KyanHaptics.tick(context)
                                tabIndex = idx
                            }
                            .padding(vertical = 8.dp),
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Text(
                            text = label,
                            fontSize = 12.sp,
                            fontWeight = if (active) FontWeight.Medium else FontWeight.Normal,
                            color = if (active) colors.textPrimary else colors.textSecondary
                        )
                    }
                }
            }

            if (tabIndex == 0) {
                PlanImporter.BUILTIN_TEMPLATES.forEach { tpl ->
                    val current = activePlan.planId == tpl.id
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(colors.bgCard)
                            .border(
                                width = if (current) 1.dp else 0.5.dp,
                                color = if (current) colors.accentBlue else colors.separator,
                                shape = RoundedCornerShape(14.dp)
                            )
                            .clickable {
                                KyanHaptics.click(context)
                                repository.applyImportedPlan(tpl.profile, tpl.starterTasks, pushToCloud = true)
                                Toast.makeText(context, "已切换「${tpl.name}」并同步双端", Toast.LENGTH_SHORT).show()
                                onDismiss()
                            }
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = tpl.name,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Medium,
                                color = colors.textPrimary
                            )
                            Text(
                                text = if (current) "当前使用" else tpl.badge,
                                fontSize = 11.sp,
                                color = if (current) colors.accentBlue else colors.textTertiary
                            )
                        }
                        Text(
                            text = tpl.description,
                            fontSize = 12.sp,
                            color = colors.textSecondary
                        )
                    }
                }
            } else {
                // Static Hosting Plan Subscription (GitHub Pages / Raw JSON, Zero Token)
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(colors.bgCard)
                        .border(0.5.dp, colors.separator, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "静态托管计划 URL 订阅（GitHub Pages / Raw JSON · 免登录）",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.textPrimary
                    )
                    OutlinedTextField(
                        value = staticUrl,
                        onValueChange = { staticUrl = it },
                        placeholder = { Text("https://raw.githubusercontent.com/.../plan.json", fontSize = 12.sp) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        PlanImporter.OFFICIAL_STATIC_PLANS.forEach { preset ->
                            val selected = staticUrl == preset.url
                            Text(
                                text = preset.label,
                                fontSize = 11.sp,
                                color = if (selected) colors.accentBlue else colors.textSecondary,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(
                                        if (selected) colors.accentBlue.copy(alpha = 0.12f)
                                        else colors.fillControl
                                    )
                                    .clickable {
                                        KyanHaptics.tick(context)
                                        staticUrl = preset.url
                                    }
                                    .padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }
                    KyanSpringPillButton(
                        text = if (fetchingUrl) "正在拉取静态计划…" else "拉取并订阅该静态 URL",
                        primary = true,
                        enabled = !fetchingUrl && staticUrl.isNotBlank(),
                        onClick = {
                            fetchingUrl = true
                            gitHubSyncClient.fetchStaticPlanUrlAsync(
                                rawUrl = staticUrl,
                                mirrorPrefix = settings.otaMirrorPrefix
                            ) { ok, bodyOrErr ->
                                fetchingUrl = false
                                if (!ok) {
                                    Toast.makeText(context, bodyOrErr, Toast.LENGTH_LONG).show()
                                } else {
                                    when (val parsed = PlanImporter.parseImportedPlan(bodyOrErr)) {
                                        is PlanImportResult.Success -> {
                                            repository.updateSettings(
                                                settings.copy(subscribedPlanUrl = staticUrl.trim()),
                                                triggerSync = false
                                            )
                                            repository.applyImportedPlan(parsed.profile, parsed.tasks, pushToCloud = true)
                                            Toast.makeText(
                                                context,
                                                "已订阅并导入「${parsed.profile.planName}」",
                                                Toast.LENGTH_SHORT
                                            ).show()
                                            onDismiss()
                                        }
                                        is PlanImportResult.Error -> {
                                            Toast.makeText(context, parsed.message, Toast.LENGTH_LONG).show()
                                        }
                                    }
                                }
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    KyanSpringPillButton(
                        text = "选择文件 (.json/.md/.csv)",
                        primary = false,
                        onClick = { filePicker.launch(arrayOf("*/*")) },
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = "复制当前计划 JSON",
                        primary = false,
                        onClick = {
                            val json = PlanImporter.buildPortableSyllabusJson(activePlan, tasks)
                            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            cm.setPrimaryClip(ClipData.newPlainText("KyanFocus Plan", json))
                            Toast.makeText(context, "已复制当前计划 JSON，可分享给他人或导入电脑端", Toast.LENGTH_SHORT).show()
                        },
                        modifier = Modifier.weight(1f)
                    )
                }

                OutlinedTextField(
                    value = rawText,
                    onValueChange = { rawText = it },
                    placeholder = {
                        Text(
                            text = "粘贴 KyanFocus JSON、AI 生成的 ```json``` 计划块、Markdown 大纲或 CSV…",
                            fontSize = 12.sp
                        )
                    },
                    minLines = 5,
                    modifier = Modifier.fillMaxWidth()
                )

                when (preview) {
                    is PlanImportResult.Success -> {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(colors.accentBlue.copy(alpha = 0.09f))
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = "校验通过：${preview.profile.planName}",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium,
                                color = colors.accentBlue
                            )
                            Text(
                                text = "${preview.profile.startDate} → ${preview.profile.examDate} · ${preview.profile.math1Name} / ${preview.profile.mech841Name} / ${preview.profile.english1Name}",
                                fontSize = 11.sp,
                                color = colors.textSecondary
                            )
                        }
                    }
                    is PlanImportResult.Error -> {
                        Text(text = preview.message, fontSize = 12.sp, color = colors.accentRed)
                    }
                    null -> Unit
                }

                Spacer(Modifier.height(2.dp))

                KyanSpringPillButton(
                    text = "确认导入并双端同步",
                    primary = true,
                    enabled = preview is PlanImportResult.Success,
                    onClick = {
                        val res = preview as? PlanImportResult.Success ?: return@KyanSpringPillButton
                        repository.applyImportedPlan(res.profile, res.tasks, pushToCloud = true)
                        Toast.makeText(context, "已导入「${res.profile.planName}」并实时同步至电脑端", Toast.LENGTH_SHORT).show()
                        onDismiss()
                    },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}
