package com.kyanfocus.ui.sheets

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.BuildConfig
import com.kyanfocus.domain.OtaManifest
import com.kyanfocus.ota.AndroidOtaUpdater
import com.kyanfocus.ota.OtaCheckResult
import com.kyanfocus.ota.OtaInstallResult
import com.kyanfocus.ui.components.KyanSpringPillButton
import com.kyanfocus.ui.theme.LocalKyanColors
import kotlinx.coroutines.launch

/**
 * Apple HIG Bottom Sheet (with visible drag handle) for GitHub Releases Android APK OTA (Module G).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OtaUpdateSheet(
    mirrorPrefix: String,
    initialManifest: OtaManifest?,
    onDismiss: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var checking by remember { mutableStateOf(false) }
    var manifest by remember { mutableStateOf(initialManifest) }
    var statusMessage by remember {
        mutableStateOf(
            if (initialManifest != null) "发现新版 ${initialManifest.tag}"
            else "点击检查 GitHub Releases 最新版本"
        )
    }
    var downloading by remember { mutableStateOf(false) }
    var progress by remember { mutableIntStateOf(0) }

    fun runCheck() {
        scope.launch {
            checking = true
            statusMessage = "正在拉取 android-latest.json…"
            when (val res = AndroidOtaUpdater.checkForUpdate(mirrorPrefix)) {
                is OtaCheckResult.UpdateAvailable -> {
                    manifest = res.manifest
                    statusMessage = "发现新版 v${res.manifest.versionName}（SHA-256 已就绪）"
                }
                is OtaCheckResult.UpToDate -> {
                    manifest = null
                    statusMessage = "当前 v${res.currentVersionName} 已是最新版本"
                }
                is OtaCheckResult.Error -> {
                    statusMessage = res.message
                }
            }
            checking = false
        }
    }

    LaunchedEffect(Unit) {
        if (initialManifest == null) runCheck()
    }

    ModalBottomSheet(
        onDismissRequest = { if (!downloading) onDismiss() },
        sheetState = sheetState,
        containerColor = colors.bgElevated
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "软件更新 · Android APK OTA",
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                color = colors.textPrimary
            )
            Text(
                text = "当前版本 v${BuildConfig.VERSION_NAME} (code ${BuildConfig.VERSION_CODE}) · 下载后强制校验 SHA-256",
                fontSize = 12.sp,
                color = colors.textTertiary
            )

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(colors.bgCard)
                    .padding(14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = statusMessage,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        color = if (manifest != null) colors.accentBlue else colors.textPrimary
                    )
                    if (manifest != null) {
                        Text(
                            text = manifest!!.changelog,
                            fontSize = 12.sp,
                            color = colors.textSecondary
                        )
                        Text(
                            text = "SHA-256: ${manifest!!.sha256.take(24)}…",
                            fontSize = 11.sp,
                            color = colors.textTertiary
                        )
                    }
                }
            }

            if (downloading || progress > 0) {
                LinearProgressIndicator(
                    progress = { (progress / 100f).coerceIn(0f, 1f) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .clip(RoundedCornerShape(999.dp)),
                    color = colors.accentBlue,
                    trackColor = colors.fillControl
                )
            }

            Spacer(Modifier.height(4.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                KyanSpringPillButton(
                    text = if (checking) "检测中…" else "重新检测",
                    primary = false,
                    enabled = !checking && !downloading,
                    onClick = { runCheck() },
                    modifier = Modifier.weight(1f)
                )
                if (manifest != null) {
                    KyanSpringPillButton(
                        text = if (downloading) "下载校验中 $progress%" else "下载并覆盖安装",
                        primary = true,
                        enabled = !downloading,
                        onClick = {
                            scope.launch {
                                downloading = true
                                progress = 5
                                when (
                                    val installRes = AndroidOtaUpdater.downloadVerifyAndInstall(
                                        context = context,
                                        manifest = manifest!!,
                                        mirrorPrefix = mirrorPrefix,
                                        onProgress = { p, msg ->
                                            progress = p
                                            statusMessage = msg
                                        }
                                    )
                                ) {
                                    is OtaInstallResult.ReadyToInstall -> {
                                        statusMessage = "已唤起系统安装器完成覆盖升级"
                                    }
                                    is OtaInstallResult.NeedsInstallPermission -> {
                                        statusMessage = "请在系统设置中允许 KyanFocus 安装未知应用后返回重试"
                                    }
                                    is OtaInstallResult.Failed -> {
                                        statusMessage = installRes.reason
                                    }
                                }
                                downloading = false
                            }
                        },
                        modifier = Modifier.weight(1.4f)
                    )
                }
            }
        }
    }
}
