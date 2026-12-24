package com.kyanfocus.ui.screens

import android.widget.Toast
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
import com.kyanfocus.BuildConfig
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.data.SupabaseRealtimeClient
import com.kyanfocus.domain.PlanImporter
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.supervision.FocusLockManager
import com.kyanfocus.supervision.RealtimeSyncForegroundService
import com.kyanfocus.supervision.UsageStatsHelper
import com.kyanfocus.ui.components.KyanGroupedCard
import com.kyanfocus.ui.components.KyanHairline
import com.kyanfocus.ui.components.KyanHaptics
import com.kyanfocus.ui.components.KyanSpringPillButton
import com.kyanfocus.ui.theme.LocalKyanColors

/**
 * High-Privilege Android Supervision Permissions, Supabase Realtime PC-Sync, Theme & Native APK OTA Settings.
 */
@Composable
fun SupervisionSettingsScreen(
    repository: KyanRepository,
    realtimeClient: SupabaseRealtimeClient,
    onOpenOtaSheet: () -> Unit,
    onOpenPlanImport: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val settings by repository.settings.collectAsState()
    val activePlan by repository.activePlan.collectAsState()
    val realtimeStatus by realtimeClient.connectionState.collectAsState()

    var audit by remember { mutableStateOf(UsageStatsHelper.auditPermissions(context)) }
    var sbUrl by remember(settings.supabaseUrl) { mutableStateOf(settings.supabaseUrl) }
    var sbKey by remember(settings.supabaseAnonKey) { mutableStateOf(settings.supabaseAnonKey) }
    var sbUser by remember(settings.userId) { mutableStateOf(settings.userId) }
    var webAiUrl by remember(settings.webAiUrl) { mutableStateOf(settings.webAiUrl) }
    var mirrorPrefix by remember(settings.otaMirrorPrefix) { mutableStateOf(settings.otaMirrorPrefix) }
    var pairingCodeInput by remember { mutableStateOf("") }

    LaunchedEffect(Unit) {
        audit = UsageStatsHelper.auditPermissions(context)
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
                    text = "监督与设置",
                    style = MaterialTheme.typography.headlineLarge,
                    color = colors.textPrimary
                )
                Text(
                    text = "无障碍硬锁 · 电脑触发手机 1 秒联动锁机 · GitHub Releases 原生 APK OTA",
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.textSecondary
                )
            }
        }

        // 1. High-Privilege Android Permissions Checklist
        item {
            KyanGroupedCard(padding = PaddingValues(vertical = 6.dp)) {
                PermissionRow(
                    title = "无障碍服务（切出摸鱼自动拉回锁屏）",
                    granted = audit.accessibilityEnabled,
                    onClick = { UsageStatsHelper.openAccessibilitySettings(context) }
                )
                KyanHairline(Modifier.padding(horizontal = 16.dp))
                PermissionRow(
                    title = "应用使用情况访问（UsageStatsManager）",
                    granted = audit.usageStatsGranted,
                    onClick = { UsageStatsHelper.openUsageAccessSettings(context) }
                )
                KyanHairline(Modifier.padding(horizontal = 16.dp))
                PermissionRow(
                    title = "全局悬浮窗权限（SYSTEM_ALERT_WINDOW）",
                    granted = audit.overlayGranted,
                    onClick = { UsageStatsHelper.openOverlaySettings(context) }
                )
                KyanHairline(Modifier.padding(horizontal = 16.dp))
                PermissionRow(
                    title = "允许安装新版 APK（原生 OTA 覆盖升级）",
                    granted = audit.installPackagesGranted,
                    onClick = { UsageStatsHelper.openInstallUnknownAppsSettings(context) }
                )
            }
        }

        // 2. Instant OLED Lock Screen Test + Background Realtime Service
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Text(
                    text = "跨端联动锁机通道 · $realtimeStatus",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                    color = colors.textPrimary
                )
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    KyanSpringPillButton(
                        text = "演练极简时钟锁屏",
                        primary = true,
                        onClick = {
                            FocusLockManager.activateLock(
                                context = context,
                                origin = "desktop_win",
                                subject = SubjectCode.MATH1,
                                taskTitle = "Windows 端专注数学一 · 跨端联动锁屏演练",
                                durationSeconds = 30 * 60
                            )
                        },
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = "启动后台常驻通道",
                        primary = false,
                        onClick = {
                            RealtimeSyncForegroundService.start(context)
                            Toast.makeText(context, "已启动 Supabase Realtime 前台常驻守护", Toast.LENGTH_SHORT).show()
                        },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // 3. Appearance Theme Override (Light / Dark / System)
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Text(
                    text = "外观主题（与 PC 端 design-tokens.json 100% 同源）",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                    color = colors.textPrimary
                )
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf("system" to "跟随系统", "light" to "浅色", "dark" to "深色 OLED").forEach { (key, label) ->
                        KyanSpringPillButton(
                            text = label,
                            primary = settings.themeOverride == key,
                            onClick = {
                                repository.updateSettings(settings.copy(themeOverride = key))
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // 4. Plan Import & 5-Second Cross-Device Pairing Code (KYANPAIR1)
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "当前计划：${activePlan.planName}",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = colors.textPrimary
                        )
                        Text(
                            text = "${activePlan.startDate} → ${activePlan.examDate}",
                            fontSize = 12.sp,
                            color = colors.textTertiary
                        )
                    }
                    KyanSpringPillButton(
                        text = "导入 / 切换",
                        primary = false,
                        onClick = onOpenPlanImport
                    )
                }

                Spacer(Modifier.height(12.dp))
                OutlinedTextField(
                    value = pairingCodeInput,
                    onValueChange = { pairingCodeInput = it },
                    label = { Text("粘贴电脑端配对码 (KYANPAIR1:...) 一键同步") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    KyanSpringPillButton(
                        text = "应用配对码并拉取计划",
                        primary = true,
                        onClick = {
                            val decoded = PlanImporter.decodePairingCode(pairingCodeInput)
                            if (decoded == null) {
                                Toast.makeText(context, "无效配对码，请从 PC 端「导入计划 → 导出与双端同步」复制", Toast.LENGTH_SHORT).show()
                            } else {
                                val next = settings.copy(
                                    supabaseUrl = decoded.supabaseUrl,
                                    supabaseAnonKey = decoded.supabaseAnonKey,
                                    userId = decoded.userId,
                                    webAiUrl = decoded.webAiUrl.ifBlank { settings.webAiUrl }
                                )
                                repository.updateSettings(next)
                                realtimeClient.connect(next)
                                pairingCodeInput = ""
                                Toast.makeText(context, "配对成功，正在同步电脑端最新计划与进度…", Toast.LENGTH_SHORT).show()
                            }
                        },
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = "立即同步",
                        primary = false,
                        onClick = {
                            realtimeClient.pullPlanProfileAsync(settings) { ok ->
                                if (!ok && settings.userId.isNotBlank()) {
                                    realtimeClient.pushPlanProfileAsync(
                                        settings,
                                        repository.buildCloudPlanPayload(settings.userId)
                                    )
                                }
                            }
                            Toast.makeText(context, "已触发双端同步", Toast.LENGTH_SHORT).show()
                        }
                    )
                }
            }
        }

        // 5. Supabase Free-Tier & Web AI & Weak-Network OTA Mirror Config
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Text(
                    text = "Supabase 免费层 / 网页 AI / OTA 弱网镜像",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = colors.textPrimary
                )
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = sbUrl,
                    onValueChange = { sbUrl = it },
                    label = { Text("Supabase Project URL") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = sbKey,
                    onValueChange = { sbKey = it },
                    label = { Text("Supabase Anon Key") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = sbUser,
                    onValueChange = { sbUser = it },
                    label = { Text("User UUID（与 PC 端填同一账号）") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = webAiUrl,
                    onValueChange = { webAiUrl = it },
                    label = { Text("网页旗舰 AI 网址（Gemini / ChatGPT / DeepSeek）") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = mirrorPrefix,
                    onValueChange = { mirrorPrefix = it },
                    label = { Text("OTA 更新源镜像前缀（弱网可选，留空直连 GitHub）") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(12.dp))
                KyanSpringPillButton(
                    text = "保存并重连 Realtime 通道",
                    primary = true,
                    onClick = {
                        val updated = settings.copy(
                            supabaseUrl = sbUrl.trim(),
                            supabaseAnonKey = sbKey.trim(),
                            userId = sbUser.trim(),
                            webAiUrl = webAiUrl.trim(),
                            otaMirrorPrefix = mirrorPrefix.trim()
                        )
                        repository.updateSettings(updated)
                        realtimeClient.connect(updated)
                        Toast.makeText(context, "配置已保存", Toast.LENGTH_SHORT).show()
                    },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        // 5. Native APK OTA Update Card
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "Android 原生 APK OTA 更新",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = colors.textPrimary
                        )
                        Text(
                            text = "当前 v${BuildConfig.VERSION_NAME} (code ${BuildConfig.VERSION_CODE}) · SHA-256 强校验",
                            fontSize = 12.sp,
                            color = colors.textTertiary
                        )
                    }
                    KyanSpringPillButton(
                        text = "检查更新",
                        primary = false,
                        onClick = onOpenOtaSheet
                    )
                }
            }
        }
    }
}

@Composable
private fun PermissionRow(
    title: String,
    granted: Boolean,
    onClick: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable {
                KyanHaptics.tick(context)
                onClick()
            }
            .padding(horizontal = 16.dp, vertical = 14.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = title,
            fontSize = 13.sp,
            color = colors.textPrimary,
            modifier = Modifier.weight(1f)
        )
        Text(
            text = if (granted) "已授权" else "去开启 ›",
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            color = if (granted) colors.accentGreen else colors.accentBlue,
            modifier = Modifier
                .clip(RoundedCornerShape(999.dp))
                .background(
                    if (granted) colors.accentGreen.copy(alpha = 0.10f)
                    else colors.accentBlue.copy(alpha = 0.10f)
                )
                .padding(horizontal = 10.dp, vertical = 4.dp)
        )
    }
}
