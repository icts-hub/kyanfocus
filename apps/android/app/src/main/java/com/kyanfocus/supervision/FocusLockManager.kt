package com.kyanfocus.supervision

import android.content.Context
import android.content.Intent
import com.kyanfocus.domain.FocusLockState
import com.kyanfocus.domain.SubjectCode
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Coordinates mobile focus locking triggered either locally or in <1 second by Windows PC
 * via Supabase Realtime. Shared between RealtimeSyncForegroundService, KyanAccessibilityService,
 * and FocusLockActivity.
 */
object FocusLockManager {

    private val _state = MutableStateFlow(FocusLockState())
    val state: StateFlow<FocusLockState> = _state.asStateFlow()

    val isLocked: Boolean
        get() = _state.value.isLocked

    /** System-essential packages always allowed during lock (dialer, system UI, KyanFocus, IME). */
    private val systemEssentialWhitelist = setOf(
        "com.kyanfocus.android",
        "com.kyanfocus.android.debug",
        "com.android.systemui",
        "com.android.dialer",
        "com.google.android.dialer",
        "com.android.incallui",
        "com.android.phone",
        "com.android.emergency",
        "com.android.packageinstaller",
        "com.google.android.packageinstaller"
    )

    /** Default study/lecture/vocab packages (100% user-editable via manual Whitelist Picker). */
    val DEFAULT_STUDY_PACKAGES: Set<String> = setOf(
        "com.icourse163.mooc",
        "com.chaoxing.mobile",
        "com.able.wisdomtree",
        "com.zhihuishu.student",
        "com.baidu.netdisk",
        "com.alicloud.databox",
        "com.quark.browser",
        "com.maimemo.android.momo",
        "cn.com.langeasy.LangEasyLexis",
        "com.shanbay.words",
        "com.shanbay.sentence",
        "com.shanbay.news",
        "com.list.words",
        "com.jiongji.andriod.card",
        "com.ichi2.anki",
        "com.eusoft.eudic",
        "com.youdao.dict",
        "com.tencent.weread",
        "cn.wps.moffice_eng",
        "com.fenbi.android.servant",
        "com.kaoyan.kyb",
        "com.tencent.wemeet.app",
        "com.alibaba.android.rimet",
        "md.obsidian",
        "notion.id",
        "com.microsoft.office.onenote"
    )

    @Volatile
    private var userAllowedPackages: Set<String> = DEFAULT_STUDY_PACKAGES

    @Volatile
    private var dndAutoLinkEnabled: Boolean = false

    @Volatile
    private var appContextRef: Context? = null

    @Volatile
    private var startedDurationSeconds: Int = 0

    var onFocusLockCompleted: ((subject: SubjectCode, taskTitle: String, elapsedSeconds: Int) -> Unit)? = null

    fun setUserAllowedPackages(packages: Set<String>) {
        userAllowedPackages = packages
    }

    fun setDndAutoLinkEnabled(enabled: Boolean) {
        dndAutoLinkEnabled = enabled
    }

    fun isPackageAllowedDuringLock(packageName: String?): Boolean {
        if (packageName.isNullOrBlank()) return true
        return systemEssentialWhitelist.contains(packageName) ||
            userAllowedPackages.contains(packageName) ||
            packageName.contains("inputmethod")
    }

    fun activateLock(
        context: Context,
        origin: String,
        subject: SubjectCode,
        taskTitle: String,
        durationSeconds: Int,
        sessionId: String? = null
    ) {
        appContextRef = context.applicationContext
        startedDurationSeconds = durationSeconds.coerceAtLeast(60)
        _state.value = FocusLockState(
            isLocked = true,
            origin = origin,
            subject = subject,
            taskTitle = taskTitle,
            remainingSeconds = durationSeconds.coerceAtLeast(60),
            sessionId = sessionId,
            blockedSwitchCount = 0
        )
        if (origin != "quiz_gate") {
            if (dndAutoLinkEnabled) {
                MeizuFlymeHelper.setFocusDndEnabled(context, true)
            }
            AicyNotificationHelper.showOngoingFocus(
                context = context,
                subjectLabel = subject.displayName,
                taskTitle = taskTitle,
                remainingSeconds = durationSeconds.coerceAtLeast(60)
            )
        }
        launchLockScreen(context)
    }

    fun releaseLock(completedNaturally: Boolean = false) {
        val prev = _state.value
        _state.value = FocusLockState(isLocked = false)
        val ctx = appContextRef ?: return
        if (dndAutoLinkEnabled) {
            MeizuFlymeHelper.setFocusDndEnabled(ctx, false)
        }
        AicyNotificationHelper.cancelOngoingFocus(ctx)
        if (completedNaturally && prev.origin != "quiz_gate") {
            if (prev.origin != "desktop_win" && startedDurationSeconds >= 60) {
                onFocusLockCompleted?.invoke(prev.subject, prev.taskTitle, startedDurationSeconds)
            }
            AicyNotificationHelper.fireAicyPulse(
                context = ctx,
                title = "本轮专注已完成 · ${prev.subject.displayName}",
                body = prev.taskTitle,
                isWarning = false
            )
        }
    }

    fun recordBlockedSwitchAttempt() {
        val cur = _state.value
        if (cur.isLocked) {
            _state.value = cur.copy(blockedSwitchCount = cur.blockedSwitchCount + 1)
        }
    }

    fun decrementSecond() {
        val cur = _state.value
        if (!cur.isLocked) return
        if (cur.remainingSeconds <= 1) {
            releaseLock(completedNaturally = true)
        } else {
            _state.value = cur.copy(remainingSeconds = cur.remainingSeconds - 1)
        }
    }

    fun launchLockScreen(context: Context) {
        val intent = Intent(context, FocusLockActivity::class.java).apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
            )
        }
        runCatching { context.startActivity(intent) }
    }
}
