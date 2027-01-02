package com.kyanfocus.supervision

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import java.time.LocalDate
import java.time.ZoneId

enum class StudyAppCategory {
    VOCAB,
    READING_STUDY
}

data class KnownStudyApp(
    val packageName: String,
    val displayName: String,
    val category: StudyAppCategory
)

data class TrackedStudyAppStat(
    val packageName: String,
    val displayName: String,
    val category: StudyAppCategory,
    val seconds: Long
) {
    val minutes: Int
        get() = (seconds / 60L).toInt()
}

data class StudyAppUsageSnapshot(
    val dateIso: String,
    val hasPermission: Boolean,
    val vocabSeconds: Long,
    val readingSeconds: Long,
    val thresholdMinutes: Int,
    val appBreakdown: List<TrackedStudyAppStat>
) {
    val vocabMinutes: Int
        get() = (vocabSeconds / 60L).toInt()

    val readingMinutes: Int
        get() = (readingSeconds / 60L).toInt()

    val totalMinutes: Int
        get() = ((vocabSeconds + readingSeconds) / 60L).toInt()

    val vocabThresholdMet: Boolean
        get() = thresholdMinutes > 0 && vocabMinutes >= thresholdMinutes
}

/**
 * Zero-friction Android UsageStatsManager tracker for Kaoyan vocab & reading apps
 * (墨墨背单词 / 不背单词 / 扇贝 / 欧路词典 / 微信读书 / WPS / AnkiDroid / Obsidian).
 *
 * Uses exact `queryEvents` foreground-session integration starting from local 00:00:00
 * so yesterday's rolling 24h UsageStats bucket never bleeds into today on Flyme / Android 14+.
 */
object StudyAppTracker {

    val KNOWN_STUDY_APPS: List<KnownStudyApp> = listOf(
        // Vocabulary & Dictionary Apps -> count toward English-1 daily vocab ring
        KnownStudyApp("com.maimemo.android.momo", "墨墨背单词", StudyAppCategory.VOCAB),
        KnownStudyApp("cn.com.langeasy.LangEasyLexis", "不背单词", StudyAppCategory.VOCAB),
        KnownStudyApp("com.shanbay.words", "扇贝单词", StudyAppCategory.VOCAB),
        KnownStudyApp("com.shanbay.sentence", "扇贝炼句", StudyAppCategory.VOCAB),
        KnownStudyApp("com.shanbay.news", "扇贝阅读", StudyAppCategory.VOCAB),
        KnownStudyApp("com.jiongji.andriod.card", "百词斩", StudyAppCategory.VOCAB),
        KnownStudyApp("com.eusoft.eudic", "欧路词典", StudyAppCategory.VOCAB),
        KnownStudyApp("com.youdao.dict", "有道词典", StudyAppCategory.VOCAB),
        KnownStudyApp("com.list.words", "List背单词", StudyAppCategory.VOCAB),
        KnownStudyApp("com.ichi2.anki", "AnkiDroid", StudyAppCategory.VOCAB),
        // Reading, Notes & Kaoyan Course Apps -> count toward mobile study minutes & heatmap
        KnownStudyApp("com.tencent.weread", "微信读书", StudyAppCategory.READING_STUDY),
        KnownStudyApp("cn.wps.moffice_eng", "WPS Office", StudyAppCategory.READING_STUDY),
        KnownStudyApp("md.obsidian", "Obsidian", StudyAppCategory.READING_STUDY),
        KnownStudyApp("notion.id", "Notion", StudyAppCategory.READING_STUDY),
        KnownStudyApp("com.microsoft.office.onenote", "OneNote", StudyAppCategory.READING_STUDY),
        KnownStudyApp("com.icourse163.mooc", "中国大学MOOC", StudyAppCategory.READING_STUDY),
        KnownStudyApp("com.chaoxing.mobile", "学习通", StudyAppCategory.READING_STUDY),
        KnownStudyApp("com.able.wisdomtree", "智慧树", StudyAppCategory.READING_STUDY),
        KnownStudyApp("com.fenbi.android.servant", "粉笔", StudyAppCategory.READING_STUDY),
        KnownStudyApp("com.kaoyan.kyb", "考研帮", StudyAppCategory.READING_STUDY)
    )

    private val APP_BY_PACKAGE: Map<String, KnownStudyApp> =
        KNOWN_STUDY_APPS.associateBy { it.packageName }

    fun displayNameForPackage(packageName: String?): String? {
        if (packageName.isNullOrBlank()) return null
        APP_BY_PACKAGE[packageName]?.let { return it.displayName }
        return when {
            packageName.contains("weread", ignoreCase = true) -> "微信读书"
            packageName.contains("eudic", ignoreCase = true) -> "欧路词典"
            packageName.contains("maimemo", ignoreCase = true) -> "墨墨背单词"
            packageName.contains("langeasy", ignoreCase = true) -> "不背单词"
            packageName.contains("shanbay", ignoreCase = true) -> "扇贝"
            packageName.contains("wps", ignoreCase = true) -> "WPS"
            packageName.contains("anki", ignoreCase = true) -> "AnkiDroid"
            packageName.contains("obsidian", ignoreCase = true) -> "Obsidian"
            packageName.contains("chrome", ignoreCase = true) ||
                packageName.contains("edge", ignoreCase = true) ||
                packageName.contains("quark", ignoreCase = true) -> "浏览器"
            packageName.contains("gallery", ignoreCase = true) ||
                packageName.contains("photos", ignoreCase = true) ||
                packageName.contains("media", ignoreCase = true) -> "图库"
            else -> null
        }
    }

    fun isTrackedStudyPackage(packageName: String?): Boolean =
        !packageName.isNullOrBlank() && APP_BY_PACKAGE.containsKey(packageName)

    fun queryTodayUsage(
        context: Context,
        thresholdMinutes: Int,
        today: LocalDate = LocalDate.now()
    ): StudyAppUsageSnapshot {
        val dateIso = today.toString()
        if (!UsageStatsHelper.hasUsageStatsPermission(context)) {
            return StudyAppUsageSnapshot(
                dateIso = dateIso,
                hasPermission = false,
                vocabSeconds = 0L,
                readingSeconds = 0L,
                thresholdMinutes = thresholdMinutes,
                appBreakdown = emptyList()
            )
        }

        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val startOfDayMs = today.atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
        val nowMs = System.currentTimeMillis()
        val durationMsByPkg = queryExactForegroundMsViaEvents(usm, startOfDayMs, nowMs)
            .ifEmpty { queryFallbackDailyStatsMs(usm, startOfDayMs, nowMs) }

        var vocabSec = 0L
        var readingSec = 0L
        val breakdown = mutableListOf<TrackedStudyAppStat>()

        for ((pkg, ms) in durationMsByPkg) {
            val appInfo = APP_BY_PACKAGE[pkg] ?: continue
            val sec = (ms / 1000L).coerceAtLeast(0L)
            if (sec < 30L) continue
            when (appInfo.category) {
                StudyAppCategory.VOCAB -> vocabSec += sec
                StudyAppCategory.READING_STUDY -> readingSec += sec
            }
            breakdown.add(
                TrackedStudyAppStat(
                    packageName = pkg,
                    displayName = appInfo.displayName,
                    category = appInfo.category,
                    seconds = sec
                )
            )
        }

        breakdown.sortByDescending { it.seconds }

        return StudyAppUsageSnapshot(
            dateIso = dateIso,
            hasPermission = true,
            vocabSeconds = vocabSec,
            readingSeconds = readingSec,
            thresholdMinutes = thresholdMinutes,
            appBreakdown = breakdown
        )
    }

    private fun queryExactForegroundMsViaEvents(
        usm: UsageStatsManager,
        startMs: Long,
        endMs: Long
    ): Map<String, Long> {
        val events = runCatching { usm.queryEvents(startMs, endMs) }.getOrNull() ?: return emptyMap()
        val totals = mutableMapOf<String, Long>()
        val activeStartByPkg = mutableMapOf<String, Long>()
        val event = UsageEvents.Event()

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            val pkg = event.packageName ?: continue
            if (!APP_BY_PACKAGE.containsKey(pkg)) continue
            val ts = event.timeStamp.coerceIn(startMs, endMs)

            when (event.eventType) {
                // ACTIVITY_RESUMED == 1 (identical constant to MOVE_TO_FOREGROUND on API 26-35)
                UsageEvents.Event.ACTIVITY_RESUMED -> {
                    activeStartByPkg.putIfAbsent(pkg, ts)
                }
                // ACTIVITY_PAUSED == 2 (identical to MOVE_TO_BACKGROUND), ACTIVITY_STOPPED == 23
                UsageEvents.Event.ACTIVITY_PAUSED,
                UsageEvents.Event.ACTIVITY_STOPPED -> {
                    val started = activeStartByPkg.remove(pkg)
                    if (started != null && ts > started) {
                        val delta = (ts - started).coerceAtMost(4L * 60L * 60L * 1000L)
                        totals[pkg] = (totals[pkg] ?: 0L) + delta
                    }
                }
            }
        }

        // If the user is currently inside a tracked study app, count up to now (capped at 2h safety)
        for ((pkg, started) in activeStartByPkg) {
            if (endMs > started) {
                val delta = (endMs - started).coerceAtMost(2L * 60L * 60L * 1000L)
                totals[pkg] = (totals[pkg] ?: 0L) + delta
            }
        }

        return totals
    }

    private fun queryFallbackDailyStatsMs(
        usm: UsageStatsManager,
        startMs: Long,
        endMs: Long
    ): Map<String, Long> {
        val stats = runCatching {
            usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startMs, endMs)
        }.getOrNull() ?: return emptyMap()

        val totals = mutableMapOf<String, Long>()
        for (s in stats) {
            val pkg = s.packageName ?: continue
            if (!APP_BY_PACKAGE.containsKey(pkg)) continue
            if (s.lastTimeUsed < startMs) continue
            val fg = s.totalTimeInForeground
            if (fg > 0L) {
                totals[pkg] = maxOf(totals[pkg] ?: 0L, fg)
            }
        }
        return totals
    }
}
