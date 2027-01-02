package com.kyanfocus.ui

import android.net.Uri
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.WbSunny
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.WbSunny
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.sp
import com.kyanfocus.data.GitHubSyncClient
import com.kyanfocus.data.KyanRepository
import com.kyanfocus.data.SupabaseRealtimeClient
import com.kyanfocus.domain.OtaManifest
import com.kyanfocus.ota.AndroidOtaUpdater
import com.kyanfocus.ota.OtaCheckResult
import com.kyanfocus.ui.components.FlymeSmallWindowHud
import com.kyanfocus.ui.components.KyanHaptics
import com.kyanfocus.ui.screens.MistakesAiScreen
import com.kyanfocus.ui.screens.SupervisionSettingsScreen
import com.kyanfocus.ui.screens.TodayScreen
import com.kyanfocus.ui.sheets.OtaUpdateSheet
import com.kyanfocus.ui.sheets.PlanImportSheet
import com.kyanfocus.ui.theme.KyanFocusTheme
import com.kyanfocus.ui.theme.LocalKyanColors

@Composable
fun KyanFocusApp(
    repository: KyanRepository,
    gitHubSyncClient: GitHubSyncClient,
    realtimeClient: SupabaseRealtimeClient,
    incomingSharedImageUri: Uri?,
    onConsumedSharedImage: () -> Unit,
    incomingSharedText: String? = null,
    onConsumedSharedText: () -> Unit = {},
    isMultiWindowMode: Boolean = false
) {
    val settings by repository.settings.collectAsState()
    val githubStatus by gitHubSyncClient.connectionState.collectAsState()
    val realtimeStatus by realtimeClient.connectionState.collectAsState()
    val effectiveSyncStatus = if (settings.isGitHubSyncReady()) githubStatus else realtimeStatus
    val systemDark = isSystemInDarkTheme()
    val darkTheme = when (settings.themeOverride) {
        "dark" -> true
        "light" -> false
        else -> systemDark
    }

    KyanFocusTheme(darkTheme = darkTheme) {
        val colors = LocalKyanColors.current
        val context = LocalContext.current
        val config = LocalConfiguration.current
        val isFlymeSmallWindow =
            isMultiWindowMode && (config.screenWidthDp < 370 || config.screenHeightDp < 540)
        var selectedTab by remember { mutableIntStateOf(0) }
        var forceFullTabsInSmallWindow by remember { mutableStateOf(false) }
        var showOtaSheet by remember { mutableStateOf(false) }
        var showPlanImportSheet by remember { mutableStateOf(false) }
        var pendingOtaManifest by remember { mutableStateOf<OtaManifest?>(null) }

        // If user shared a screenshot or text snippet from any Android app, jump straight to Mistakes & AI Bridge!
        LaunchedEffect(incomingSharedImageUri, incomingSharedText) {
            if (incomingSharedImageUri != null || !incomingSharedText.isNullOrBlank()) {
                selectedTab = 1
                forceFullTabsInSmallWindow = true
            }
        }

        // Reset override when leaving Flyme small window
        LaunchedEffect(isFlymeSmallWindow) {
            if (!isFlymeSmallWindow) forceFullTabsInSmallWindow = false
        }

        // Silent startup Android APK OTA check
        LaunchedEffect(settings.otaMirrorPrefix) {
            when (val res = AndroidOtaUpdater.checkForUpdate(settings.otaMirrorPrefix)) {
                is OtaCheckResult.UpdateAvailable -> {
                    pendingOtaManifest = res.manifest
                    showOtaSheet = true
                }
                else -> Unit
            }
        }

        if (isFlymeSmallWindow && !forceFullTabsInSmallWindow) {
            FlymeSmallWindowHud(
                repository = repository,
                onJumpToAiCapture = {
                    selectedTab = 1
                    forceFullTabsInSmallWindow = true
                }
            )
            return@KyanFocusTheme
        }

        val navItems = listOf(
            Triple("今日", Icons.Filled.WbSunny, Icons.Outlined.WbSunny),
            Triple("错题与AI", Icons.Filled.AutoAwesome, Icons.Outlined.AutoAwesome),
            Triple("监督与设置", Icons.Filled.Shield, Icons.Outlined.Shield)
        )

        Scaffold(
            modifier = Modifier.fillMaxSize(),
            containerColor = colors.bgCanvas,
            bottomBar = {
                NavigationBar(containerColor = colors.bgCard) {
                    navItems.forEachIndexed { idx, (label, filled, outlined) ->
                        val selected = selectedTab == idx
                        NavigationBarItem(
                            selected = selected,
                            onClick = {
                                KyanHaptics.tick(context)
                                selectedTab = idx
                            },
                            icon = {
                                Icon(
                                    imageVector = if (selected) filled else outlined,
                                    contentDescription = label
                                )
                            },
                            label = { Text(label, fontSize = 11.sp) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = colors.accentBlue,
                                selectedTextColor = colors.accentBlue,
                                indicatorColor = colors.accentBlue.copy(alpha = 0.12f),
                                unselectedIconColor = colors.textTertiary,
                                unselectedTextColor = colors.textTertiary
                            )
                        )
                    }
                }
            }
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                when (selectedTab) {
                    0 -> TodayScreen(
                        repository = repository,
                        realtimeStatus = effectiveSyncStatus,
                        onJumpToMistakes = { selectedTab = 1 },
                        onOpenPlanImport = { showPlanImportSheet = true }
                    )
                    1 -> MistakesAiScreen(
                        repository = repository,
                        incomingSharedImageUri = incomingSharedImageUri,
                        onConsumedSharedImage = onConsumedSharedImage,
                        incomingSharedText = incomingSharedText,
                        onConsumedSharedText = onConsumedSharedText
                    )
                    else -> SupervisionSettingsScreen(
                        repository = repository,
                        gitHubSyncClient = gitHubSyncClient,
                        realtimeClient = realtimeClient,
                        onOpenOtaSheet = { showOtaSheet = true },
                        onOpenPlanImport = { showPlanImportSheet = true }
                    )
                }
            }
        }

        if (showPlanImportSheet) {
            PlanImportSheet(
                repository = repository,
                gitHubSyncClient = gitHubSyncClient,
                onDismiss = { showPlanImportSheet = false }
            )
        }

        if (showOtaSheet) {
            OtaUpdateSheet(
                mirrorPrefix = settings.otaMirrorPrefix,
                initialManifest = pendingOtaManifest,
                onDismiss = { showOtaSheet = false }
            )
        }
    }
}
