package com.kyanfocus.ui.sheets

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.ui.components.KyanHaptics
import com.kyanfocus.ui.components.KyanSpringPillButton
import com.kyanfocus.ui.theme.LocalKyanColors

private data class InstalledLaunchApp(
    val packageName: String,
    val label: String
)

/**
 * Manual Focus Lock Whitelist Picker for Android:
 * Lists all user-installed launchable apps via `<queries>` MAIN/LAUNCHER so the user can
 * tap to allow/disallow any course, vocab, PDF, or browser app during focus lock.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppWhitelistSheet(
    repository: KyanRepository,
    onDismiss: () -> Unit
) {
    val colors = LocalKyanColors.current
    val context = LocalContext.current
    val allowed by repository.allowedLockPackages.collectAsState()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var query by remember { mutableStateOf("") }
    var onlySelected by remember { mutableStateOf(false) }

    val installedApps = remember(context) {
        val pm = context.packageManager
        val launcherIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val selfPkg = context.packageName
        runCatching {
            pm.queryIntentActivities(launcherIntent, 0)
                .mapNotNull { ri ->
                    val pkg = ri.activityInfo?.packageName ?: return@mapNotNull null
                    if (pkg == selfPkg) return@mapNotNull null
                    val label = ri.loadLabel(pm)?.toString()?.trim().orEmpty().ifBlank { pkg }
                    InstalledLaunchApp(pkg, label)
                }
                .distinctBy { it.packageName }
                .sortedBy { it.label.lowercase() }
        }.getOrDefault(emptyList())
    }

    val filtered = remember(installedApps, allowed, query, onlySelected) {
        val q = query.trim().lowercase()
        installedApps
            .filter { app ->
                val matchesSearch = q.isEmpty() ||
                    app.label.lowercase().contains(q) ||
                    app.packageName.lowercase().contains(q)
                val matchesFilter = !onlySelected || allowed.contains(app.packageName)
                matchesSearch && matchesFilter
            }
            .sortedWith(compareByDescending<InstalledLaunchApp> { allowed.contains(it.packageName) }.thenBy { it.label.lowercase() })
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = colors.bgElevated
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "手动选择锁屏白名单 App",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = colors.textPrimary
                    )
                    Text(
                        text = "勾选的应用在专注锁屏期间允许切换使用（当前已放行 ${allowed.size} 个）",
                        fontSize = 12.sp,
                        color = colors.textTertiary
                    )
                }
            }

            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("搜索本机已安装应用名或包名…", fontSize = 12.sp) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                KyanSpringPillButton(
                    text = "全部 (${installedApps.size})",
                    primary = !onlySelected,
                    onClick = { onlySelected = false }
                )
                KyanSpringPillButton(
                    text = "仅看已放行",
                    primary = onlySelected,
                    onClick = { onlySelected = true }
                )
                Spacer(Modifier.weight(1f))
                Text(
                    text = "恢复默认",
                    fontSize = 12.sp,
                    color = colors.accentBlue,
                    modifier = Modifier
                        .clickable {
                            KyanHaptics.tick(context)
                            repository.resetAllowedLockPackagesToDefault()
                        }
                        .padding(horizontal = 6.dp, vertical = 4.dp)
                )
            }

            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 380.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                items(filtered, key = { it.packageName }) { app ->
                    val checked = allowed.contains(app.packageName)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(
                                if (checked) colors.accentBlue.copy(alpha = 0.09f)
                                else colors.bgCard
                            )
                            .border(
                                width = 0.5.dp,
                                color = if (checked) colors.accentBlue.copy(alpha = 0.35f) else colors.separator,
                                shape = RoundedCornerShape(12.dp)
                            )
                            .clickable {
                                KyanHaptics.tick(context)
                                repository.toggleAllowedLockPackage(app.packageName)
                            }
                            .padding(horizontal = 14.dp, vertical = 11.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = app.label,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Medium,
                                color = colors.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = app.packageName,
                                fontSize = 11.sp,
                                color = colors.textTertiary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Box(
                            modifier = Modifier
                                .size(22.dp)
                                .clip(CircleShape)
                                .background(if (checked) colors.accentBlue else Color.Transparent)
                                .border(
                                    width = 1.5.dp,
                                    color = if (checked) colors.accentBlue else colors.separator,
                                    shape = CircleShape
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            if (checked) {
                                Icon(
                                    imageVector = Icons.Filled.Check,
                                    contentDescription = "已放行",
                                    tint = Color.White,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }
                    }
                }
            }

            Spacer(Modifier.height(2.dp))
            KyanSpringPillButton(
                text = "完成",
                primary = true,
                onClick = onDismiss,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}
