package com.kyanfocus.supervision

import android.app.usage.UsageStatsManager
import android.content.Context
import java.time.LocalDate
import java.time.ZoneId

data class DailyQuotaStatus(
    val usedMinutes: Int,
    val limitMinutes: Int,
    val exceeded: Boolean,
    val topOffenderPkg: String?
)

/**
 * All-Day Entertainment App Quota Enforcer powered by Android UsageStatsManager.
 * Even when no manual focus timer is active, tracks cumulative daily screen time on
 * entertainment/game apps and triggers FocusLockActivity once the user's daily budget runs out.
 */
object DailyQuotaMonitor {

    val DEFAULT_ENTERTAINMENT_PACKAGES: Set<String> = setOf(
        "com.ss.android.ugc.aweme",        // 抖音
        "com.ss.android.ugc.aweme.lite",   // 抖音极速版
        "tv.danmaku.bili",                 // Bilibili (auto-skipped if user whitelisted it!)
        "com.xingin.xhs",                  // 小红书
        "com.sina.weibo",                  // 微博
        "com.zhihu.android",               // 知乎
        "com.smile.gifmaker",              // 快手
        "air.tv.douyu.android",            // 斗鱼
        "com.duowan.kiwi",                 // 虎牙
        "com.tencent.tmgp.sgame",          // 王者荣耀
        "com.tencent.tmgp.pubgmhd",        // 和平精英
        "com.miHoYo.Yuanshen",             // 原神
        "com.miHoYo.hkrpg",                // 崩坏星穹铁道
        "com.google.android.youtube",      // YouTube
        "com.tencent.qqlive",              // 腾讯视频
        "com.qiyi.video"                   // 爱奇艺
    )

    @Volatile
    private var quizGraceUntilMs: Long = 0L

    fun grantQuizGracePass(minutes: Int = 10) {
        quizGraceUntilMs = System.currentTimeMillis() + minutes.coerceAtLeast(1) * 60_000L
    }

    fun hasActiveGracePass(): Boolean = System.currentTimeMillis() < quizGraceUntilMs

    fun isDistractingPackage(packageName: String?): Boolean {
        if (packageName.isNullOrBlank()) return false
        if (FocusLockManager.isPackageAllowedDuringLock(packageName)) return false
        return DEFAULT_ENTERTAINMENT_PACKAGES.contains(packageName)
    }

    fun queryTodayStatus(context: Context, limitMinutes: Int): DailyQuotaStatus {
        if (limitMinutes <= 0 || !UsageStatsHelper.hasUsageStatsPermission(context)) {
            return DailyQuotaStatus(0, limitMinutes, false, null)
        }
        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val startOfDayMs = LocalDate.now()
            .atStartOfDay(ZoneId.systemDefault())
            .toInstant()
            .toEpochMilli()
        val nowMs = System.currentTimeMillis()
        val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startOfDayMs, nowMs)
            ?: return DailyQuotaStatus(0, limitMinutes, false, null)

        var totalMs = 0L
        var topPkg: String? = null
        var topMs = 0L
        for (s in stats) {
            val pkg = s.packageName ?: continue
            if (!isDistractingPackage(pkg)) continue
            val fg = s.totalTimeInForeground
            if (fg > 0L) {
                totalMs += fg
                if (fg > topMs) {
                    topMs = fg
                    topPkg = pkg
                }
            }
        }
        val usedMinutes = (totalMs / 60_000L).toInt()
        return DailyQuotaStatus(
            usedMinutes = usedMinutes,
            limitMinutes = limitMinutes,
            exceeded = usedMinutes >= limitMinutes,
            topOffenderPkg = topPkg
        )
    }
}
