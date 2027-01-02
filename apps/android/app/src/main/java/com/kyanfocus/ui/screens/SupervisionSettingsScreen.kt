package com.kyanfocus.ui.screens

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
import com.kyanfocus.KyanFocusApplication
import com.kyanfocus.data.GitHubSyncClient
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.data.SupabaseRealtimeClient
import com.kyanfocus.domain.PlanImporter
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.supervision.AicyNotificationHelper
import com.kyanfocus.supervision.DailyQuotaMonitor
import com.kyanfocus.supervision.FocusLockManager
import com.kyanfocus.supervision.MeizuFlymeHelper
import com.kyanfocus.supervision.RealtimeSyncForegroundService
import com.kyanfocus.supervision.UsageStatsHelper
import com.kyanfocus.ui.components.KyanGroupedCard
import com.kyanfocus.ui.components.KyanHairline
import com.kyanfocus.ui.components.KyanHaptics
import com.kyanfocus.ui.components.KyanSpringPillButton
import com.kyanfocus.ui.sheets.AppWhitelistSheet
import com.kyanfocus.ui.theme.LocalKyanColors

/**
 * High-Privilege Android Supervision Permissions, Supabase Realtime PC-Sync, Theme & Native APK OTA Settings.
 */
@Composable
fun SupervisionSettingsScreen(
    repository: KyanRepository,
    gitHubSyncClient: GitHubSyncClient,
    realtimeClient: SupabaseRealtimeClient,
    onOpenOtaSheet: () -> Unit,
    onOpenPlanImport: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val settings by repository.settings.collectAsState()
    val studyUsage by repository.studyAppUsage.collectAsState()
    val activePlan by repository.activePlan.collectAsState()
    val allowedLockPkgs by repository.allowedLockPackages.collectAsState()
    val githubStatus by gitHubSyncClient.connectionState.collectAsState()
    val realtimeStatus by realtimeClient.connectionState.collectAsState()
    val effectiveChannelStatus = if (settings.isGitHubSyncReady()) githubStatus else realtimeStatus

    var showWhitelistSheet by remember { mutableStateOf(false) }

    var audit by remember { mutableStateOf(UsageStatsHelper.auditPermissions(context)) }
    var quotaStatus by remember(settings.dailyEntertainmentQuotaMinutes) {
        mutableStateOf(
            DailyQuotaMonitor.queryTodayStatus(context, settings.dailyEntertainmentQuotaMinutes)
        )
    }
    var ghRepo by remember(settings.githubRepo) { mutableStateOf(settings.githubRepo.ifBlank { "icts-hub/kyanfocus-data" }) }
    var ghBranch by remember(settings.githubBranch) { mutableStateOf(settings.githubBranch.ifBlank { "main" }) }
    var ghToken by remember(settings.githubToken) { mutableStateOf(settings.githubToken) }
    var showSupabaseOptional by remember { mutableStateOf(settings.supabaseUrl.isNotBlank()) }
    var sbUrl by remember(settings.supabaseUrl) { mutableStateOf(settings.supabaseUrl) }
    var sbKey by remember(settings.supabaseAnonKey) { mutableStateOf(settings.supabaseAnonKey) }
    var sbUser by remember(settings.userId) { mutableStateOf(settings.userId) }
    var webAiUrl by remember(settings.webAiUrl) { mutableStateOf(settings.webAiUrl) }
    var mirrorPrefix by remember(settings.otaMirrorPrefix) { mutableStateOf(settings.otaMirrorPrefix) }
    var pairingCodeInput by remember { mutableStateOf("") }

    val exportBackupLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri != null) {
            runCatching {
                val json = repository.exportFullLocalBackupJson()
                context.contentResolver.openOutputStream(uri)?.use { out ->
                    out.write(json.toByteArray(Charsets.UTF_8))
                }
                Toast.makeText(context, "已导出本地完整备份 (.kyanbackup)", Toast.LENGTH_SHORT).show()
            }.onFailure {
                Toast.makeText(context, "导出失败：${it.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    val importBackupLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            runCatching {
                val text = context.contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
                val res = repository.importFullLocalBackupJson(text)
                Toast.makeText(
                    context,
                    res.getOrElse { "导入失败：${it.message}" },
                    Toast.LENGTH_LONG
                ).show()
            }.onFailure {
                Toast.makeText(context, "读取备份失败：${it.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    LaunchedEffect(Unit) {
        audit = UsageStatsHelper.auditPermissions(context)
        repository.reconcileStudyAppUsage(context, notifyOnAutoCheckin = false)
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
                    text = "设置",
                    style = MaterialTheme.typography.headlineLarge,
                    color = colors.textPrimary
                )
            }
        }

        // 1. High-Privilege Android Permissions Checklist
        item {
            KyanGroupedCard(padding = PaddingValues(vertical = 6.dp)) {
                PermissionRow(
                    title = "无障碍服务",
                    granted = audit.accessibilityEnabled,
                    onClick = { UsageStatsHelper.openAccessibilitySettings(context) }
                )
                KyanHairline(Modifier.padding(horizontal = 16.dp))
                PermissionRow(
                    title = "使用情况访问",
                    granted = audit.usageStatsGranted,
                    onClick = { UsageStatsHelper.openUsageAccessSettings(context) }
                )
                KyanHairline(Modifier.padding(horizontal = 16.dp))
                PermissionRow(
                    title = "悬浮窗权限",
                    granted = audit.overlayGranted,
                    onClick = { UsageStatsHelper.openOverlaySettings(context) }
                )
                KyanHairline(Modifier.padding(horizontal = 16.dp))
                PermissionRow(
                    title = "允许安装应用",
                    granted = audit.installPackagesGranted,
                    onClick = { UsageStatsHelper.openInstallUnknownAppsSettings(context) }
                )
                KyanHairline(Modifier.padding(horizontal = 16.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            KyanHaptics.tick(context)
                            showWhitelistSheet = true
                        }
                        .padding(horizontal = 16.dp, vertical = 14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "锁屏白名单 App",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium,
                            color = colors.textPrimary
                        )
                        Text(
                            text = "已放行 ${allowedLockPkgs.size} 个",
                            fontSize = 11.sp,
                            color = colors.textTertiary
                        )
                    }
                    Text(
                        text = "选择 ›",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.accentBlue,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(colors.accentBlue.copy(alpha = 0.10f))
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }
        }

        // 2. All-Day Entertainment App Daily Quota Lock
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "全天娱乐 App 限额",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.textPrimary
                    )
                    Text(
                        text = if (settings.dailyEntertainmentQuotaMinutes > 0)
                            "今日 ${quotaStatus.usedMinutes}/${settings.dailyEntertainmentQuotaMinutes}m"
                        else "已关",
                        fontSize = 12.sp,
                        color = if (quotaStatus.exceeded) colors.accentRed else colors.accentBlue
                    )
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(0 to "关", 15 to "15m", 30 to "30m", 45 to "45m", 60 to "60m").forEach { (mins, lbl) ->
                        KyanSpringPillButton(
                            text = lbl,
                            primary = settings.dailyEntertainmentQuotaMinutes == mins,
                            onClick = {
                                repository.updateSettings(settings.copy(dailyEntertainmentQuotaMinutes = mins))
                                quotaStatus = DailyQuotaMonitor.queryTodayStatus(context, mins)
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                KyanHairline()
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "打开娱乐 App 先过 3 张微卡",
                        fontSize = 13.sp,
                        color = colors.textPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = if (settings.entertainmentQuizGate) "已开启" else "已关闭",
                        primary = settings.entertainmentQuizGate,
                        onClick = {
                            repository.updateSettings(
                                settings.copy(entertainmentQuizGate = !settings.entertainmentQuizGate)
                            )
                        }
                    )
                }
            }
        }

        // 2.2 Passive Vocab & Reading App Auto-Link (墨墨 / 不背单词 / 扇贝 / 欧路 / 微信读书 / WPS)
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "背词与阅读 App 自动消环",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.textPrimary
                    )
                    Text(
                        text = if (settings.autoVocabCheckinMinutes > 0) {
                            if (studyUsage.vocabThresholdMet) "今日已达标 · ${studyUsage.vocabMinutes}m"
                            else "今日 ${studyUsage.vocabMinutes}/${settings.autoVocabCheckinMinutes}m"
                        } else "已关",
                        fontSize = 12.sp,
                        color = colors.accentBlue
                    )
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(0 to "关", 10 to "10m", 15 to "15m", 20 to "20m", 30 to "30m").forEach { (mins, lbl) ->
                        KyanSpringPillButton(
                            text = lbl,
                            primary = settings.autoVocabCheckinMinutes == mins,
                            onClick = {
                                repository.updateSettings(settings.copy(autoVocabCheckinMinutes = mins))
                                repository.reconcileStudyAppUsage(context, notifyOnAutoCheckin = true)
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                KyanHairline()
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val detail = if (!studyUsage.hasPermission) {
                        "授权「使用情况访问」即可自动识别墨墨 / 不背单词 / 欧路 / 微信读书"
                    } else if (studyUsage.appBreakdown.isEmpty()) {
                        "今日暂未检测到背词 / 阅读 App 使用记录"
                    } else {
                        studyUsage.appBreakdown.take(4).joinToString(" · ") {
                            "${it.displayName} ${it.minutes}m"
                        }
                    }
                    Text(
                        text = detail,
                        fontSize = 11.sp,
                        color = colors.textTertiary,
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = if (!studyUsage.hasPermission) "去授权" else "立即同步",
                        primary = false,
                        onClick = {
                            if (!studyUsage.hasPermission) {
                                UsageStatsHelper.openUsageAccessSettings(context)
                            } else {
                                val snap = repository.reconcileStudyAppUsage(context, notifyOnAutoCheckin = true)
                                Toast.makeText(
                                    context,
                                    "已更新：背词 ${snap.vocabMinutes}m · 阅读 ${snap.readingMinutes}m",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                        }
                    )
                }
            }
        }

        // 2.5 Meizu 21 / Flyme AIOS System-Level Hardware & OS Deep Adaptation
        item {
            val dndGranted = MeizuFlymeHelper.hasDndAccess(context)
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Text(
                    text = if (MeizuFlymeHelper.isMeizuDevice()) "魅族 21 · Flyme 系统级适配" else "系统硬件深适配（Flyme / OLED / DND）",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = colors.textPrimary
                )
                Spacer(Modifier.height(10.dp))

                // DND Auto-Link
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "锁机自动开系统勿扰 (DND)",
                        fontSize = 13.sp,
                        color = colors.textPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = if (!dndGranted) "去授权" else if (settings.dndAutoLink) "已开启" else "未开启",
                        primary = dndGranted && settings.dndAutoLink,
                        onClick = {
                            if (!dndGranted) {
                                MeizuFlymeHelper.openDndPolicySettings(context)
                            } else {
                                repository.updateSettings(settings.copy(dndAutoLink = !settings.dndAutoLink))
                            }
                        }
                    )
                }

                Spacer(Modifier.height(8.dp))
                KyanHairline()
                Spacer(Modifier.height(8.dp))

                // Face-Down Desk Auto-Focus Lock
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "倒扣桌面 2 秒自动锁机",
                        fontSize = 13.sp,
                        color = colors.textPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = if (settings.faceDownAutoLock) "已开启" else "未开启",
                        primary = settings.faceDownAutoLock,
                        onClick = {
                            val nextVal = !settings.faceDownAutoLock
                            repository.updateSettings(settings.copy(faceDownAutoLock = nextVal))
                            (context.applicationContext as? KyanFocusApplication)?.syncFaceDownSensor(nextVal)
                        }
                    )
                }

                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    KyanSpringPillButton(
                        text = "Flyme 保活",
                        primary = false,
                        onClick = { MeizuFlymeHelper.openFlymeKeepAliveSettings(context) },
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = "Aicy 光环通道",
                        primary = false,
                        onClick = { MeizuFlymeHelper.openAicyRingChannelSettings(context) },
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = "试闪光环",
                        primary = false,
                        onClick = {
                            KyanHaptics.taskComplete(context)
                            AicyNotificationHelper.fireAicyPulse(
                                context = context,
                                title = "KyanFocus · Aicy 灵动光环测试",
                                body = "熄屏倒扣时将通过背部光环提示专注完成"
                            )
                        },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // 3. Instant OLED Lock Screen Test + Background Sync Service
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Text(
                    text = "跨端联动锁机通道 · $effectiveChannelStatus",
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
                            Toast.makeText(context, "已启动跨端专注守护通道（ETag 0 消耗）", Toast.LENGTH_SHORT).show()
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
                    text = "外观",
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

        // 4. Plan Import & 5-Second Cross-Device Pairing Code (KYANPAIR2 / KYANPAIR1)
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
                    label = { Text("配对码 (KYANPAIR2:...)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    KyanSpringPillButton(
                        text = "配对",
                        primary = true,
                        onClick = {
                            val decoded = PlanImporter.decodePairingCode(pairingCodeInput)
                            if (decoded == null) {
                                Toast.makeText(context, "无效配对码，请从 PC 端「导入计划 → 导出与双端同步」复制", Toast.LENGTH_SHORT).show()
                            } else {
                                val next = settings.copy(
                                    githubRepo = decoded.githubRepo.ifBlank { settings.githubRepo },
                                    githubToken = decoded.githubToken.ifBlank { settings.githubToken },
                                    githubBranch = decoded.githubBranch.ifBlank { settings.githubBranch },
                                    subscribedPlanUrl = decoded.subscribedPlanUrl.ifBlank { settings.subscribedPlanUrl },
                                    supabaseUrl = decoded.supabaseUrl.ifBlank { settings.supabaseUrl },
                                    supabaseAnonKey = decoded.supabaseAnonKey.ifBlank { settings.supabaseAnonKey },
                                    userId = decoded.userId.ifBlank { settings.userId },
                                    webAiUrl = decoded.webAiUrl.ifBlank { settings.webAiUrl }
                                )
                                repository.updateSettings(next)
                                if (next.isGitHubSyncReady()) {
                                    gitHubSyncClient.startPolling(next) {
                                        repository.buildCloudPlanPayload("github-sync")
                                    }
                                    runCatching { RealtimeSyncForegroundService.start(context) }
                                }
                                if (next.supabaseUrl.isNotBlank() && next.supabaseAnonKey.isNotBlank()) {
                                    realtimeClient.connect(next)
                                }
                                pairingCodeInput = ""
                                Toast.makeText(context, "配对成功，已开启全自动双端同步（无需手动刷新）", Toast.LENGTH_SHORT).show()
                            }
                        },
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = "立即同步",
                        primary = false,
                        onClick = {
                            if (settings.isGitHubSyncReady()) {
                                gitHubSyncClient.pullSyncStateOnceAsync(settings) { ok ->
                                    if (!ok) {
                                        gitHubSyncClient.pushSyncStateAsync(
                                            settings,
                                            repository.buildCloudPlanPayload("github-sync")
                                        )
                                    }
                                }
                                Toast.makeText(context, "已触发 GitHub 私有仓双向同步", Toast.LENGTH_SHORT).show()
                            } else {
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
                        }
                    )
                }
            }
        }

        // 5. Primary Recommended Sync: GitHub Private Repo (¥0 Never Pauses) + Web AI & OTA Mirror
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Text(
                    text = "GitHub 同步",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = colors.textPrimary
                )
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = ghRepo,
                        onValueChange = { ghRepo = it },
                        label = { Text("仓库 (owner/repo)") },
                        singleLine = true,
                        modifier = Modifier.weight(1.7f)
                    )
                    OutlinedTextField(
                        value = ghBranch,
                        onValueChange = { ghBranch = it },
                        label = { Text("分支") },
                        singleLine = true,
                        modifier = Modifier.weight(0.8f)
                    )
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = ghToken,
                    onValueChange = { ghToken = it },
                    label = { Text("GitHub Token") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = webAiUrl,
                    onValueChange = { webAiUrl = it },
                    label = { Text("网页 AI 网址") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = mirrorPrefix,
                    onValueChange = { mirrorPrefix = it },
                    label = { Text("更新镜像前缀") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(12.dp))
                KyanSpringPillButton(
                    text = "保存",
                    primary = true,
                    onClick = {
                        val updated = settings.copy(
                            githubRepo = ghRepo.trim().ifBlank { "icts-hub/kyanfocus-data" },
                            githubBranch = ghBranch.trim().ifBlank { "main" },
                            githubToken = ghToken.trim(),
                            webAiUrl = webAiUrl.trim(),
                            otaMirrorPrefix = mirrorPrefix.trim()
                        )
                        repository.updateSettings(updated)
                        if (updated.isGitHubSyncReady()) {
                            gitHubSyncClient.testConnectionAsync(updated) { ok, msg ->
                                Toast.makeText(context, msg, Toast.LENGTH_LONG).show()
                                if (ok) {
                                    gitHubSyncClient.startPolling(updated) {
                                        repository.buildCloudPlanPayload("github-sync")
                                    }
                                    runCatching { RealtimeSyncForegroundService.start(context) }
                                }
                            }
                        } else {
                            Toast.makeText(context, "设置已保存", Toast.LENGTH_SHORT).show()
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(Modifier.height(12.dp))
                KyanHairline()
                Spacer(Modifier.height(8.dp))

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { showSupabaseOptional = !showSupabaseOptional }
                        .padding(vertical = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Supabase",
                        fontSize = 12.sp,
                        color = colors.textSecondary
                    )
                    Text(
                        text = if (showSupabaseOptional) "收起" else "展开 ›",
                        fontSize = 12.sp,
                        color = colors.textTertiary
                    )
                }

                if (showSupabaseOptional) {
                    Spacer(Modifier.height(8.dp))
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
                        label = { Text("User UUID") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(10.dp))
                    KyanSpringPillButton(
                        text = "保存并重连 Supabase",
                        primary = false,
                        onClick = {
                            val updated = settings.copy(
                                supabaseUrl = sbUrl.trim(),
                                supabaseAnonKey = sbKey.trim(),
                                userId = sbUser.trim()
                            )
                            repository.updateSettings(updated)
                            realtimeClient.connect(updated)
                            Toast.makeText(context, "Supabase 通道已保存", Toast.LENGTH_SHORT).show()
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }

        // 5. Native APK OTA Update & Full Local Backup Card
        item {
            KyanGroupedCard(padding = PaddingValues(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "本地完整备份（支持与 PC 互导）",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        color = colors.textPrimary,
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    KyanSpringPillButton(
                        text = "导出 .kyanbackup",
                        primary = false,
                        onClick = {
                            exportBackupLauncher.launch("kyanfocus-${java.time.LocalDate.now()}.kyanbackup")
                        },
                        modifier = Modifier.weight(1f)
                    )
                    KyanSpringPillButton(
                        text = "导入恢复",
                        primary = false,
                        onClick = {
                            importBackupLauncher.launch(arrayOf("application/json", "*/*"))
                        },
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(12.dp))
                KyanHairline()
                Spacer(Modifier.height(12.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "软件更新",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = colors.textPrimary
                        )
                        Text(
                            text = "v${BuildConfig.VERSION_NAME}",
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

    if (showWhitelistSheet) {
        AppWhitelistSheet(
            repository = repository,
            onDismiss = { showWhitelistSheet = false }
        )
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
