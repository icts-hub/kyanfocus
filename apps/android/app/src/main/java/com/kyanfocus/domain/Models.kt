package com.kyanfocus.domain

import java.time.LocalDate
import java.time.temporal.ChronoUnit

enum class SubjectCode(val code: String, val displayName: String) {
    MATH1("math1", "数学一"),
    MECH841("mech841", "841 机械原理"),
    ENGLISH1("english1", "英语一"),
    POLITICS("politics", "政治");

    companion object {
        fun fromCode(code: String?): SubjectCode =
            entries.firstOrNull { it.code.equals(code, ignoreCase = true) } ?: MATH1
    }
}

enum class MasteryLevel(val code: String, val label: String) {
    FORGOT("forgot", "忘记"),
    FUZZY("fuzzy", "模糊"),
    MASTERED("mastered", "掌握")
}

data class MobileTask(
    val id: String,
    val subject: SubjectCode,
    val title: String,
    val sourceRef: String,
    val slot: String,
    val estimatedMinutes: Int,
    val completed: Boolean = false
)

data class MistakeCard(
    val id: String,
    val subject: SubjectCode,
    val bookRef: String,
    val pageNo: String = "",
    val questionNo: String = "",
    val coreInsight: String,
    val photoUri: String? = null,
    val mastery: MasteryLevel = MasteryLevel.FUZZY,
    val intervalStep: Int = 1,
    val intervalDays: Int = 3,
    val nextReviewDate: String = LocalDate.now().toString()
)

data class AiScenarioPreset(
    val id: String,
    val subject: SubjectCode,
    val label: String,
    val shortLabel: String,
    val prompt: String
)

data class OtaManifest(
    val versionCode: Int,
    val versionName: String,
    val tag: String,
    val publishedAt: String,
    val changelog: String,
    val apkUrl: String,
    val sha256: String
)

data class SyncSettings(
    val supabaseUrl: String = "",
    val supabaseAnonKey: String = "",
    val userId: String = "",
    val webAiUrl: String = "https://gemini.google.com/app",
    val otaMirrorPrefix: String = "",
    val themeOverride: String = "system", // "system" | "light" | "dark"
    val shelvedUntilDate: String = ""
)

data class FocusLockState(
    val isLocked: Boolean = false,
    val origin: String = "mobile", // "desktop_win" | "mobile"
    val subject: SubjectCode = SubjectCode.MATH1,
    val taskTitle: String = "西电机电 2028 考研专注中",
    val remainingSeconds: Int = 0,
    val sessionId: String? = null,
    val blockedSwitchCount: Int = 0
)

object KaoyanCalendar {
    val START_DATE: LocalDate = LocalDate.of(2026, 12, 24)
    val EXAM_DATE: LocalDate = LocalDate.of(2027, 12, 20)
    val EBBINGHAUS_INTERVALS = intArrayOf(1, 3, 7, 15, 30)

    fun daysUntilExam(today: LocalDate = LocalDate.now()): Long =
        ChronoUnit.DAYS.between(today, EXAM_DATE).coerceAtLeast(0)

    fun studyDayIndex(today: LocalDate = LocalDate.now()): Int {
        val diff = ChronoUnit.DAYS.between(START_DATE, today).toInt()
        return if (diff < 0) 0 else (diff + 1).coerceAtMost(361)
    }

    fun currentPhaseName(today: LocalDate = LocalDate.now()): String = when {
        today.isBefore(START_DATE) -> "考前预热"
        today.isBefore(LocalDate.of(2027, 7, 1)) -> "基础期"
        today.isBefore(LocalDate.of(2027, 10, 1)) -> "强化期"
        today.isBefore(LocalDate.of(2027, 12, 1)) -> "真题期"
        else -> "冲刺期"
    }

    fun nextMistakeSchedule(card: MistakeCard, mastery: MasteryLevel, today: LocalDate = LocalDate.now()): MistakeCard {
        val nextStep = when (mastery) {
            MasteryLevel.FORGOT -> 0
            MasteryLevel.FUZZY -> card.intervalStep.coerceAtLeast(1)
            MasteryLevel.MASTERED -> (card.intervalStep + 1).coerceAtMost(EBBINGHAUS_INTERVALS.lastIndex)
        }
        val days = EBBINGHAUS_INTERVALS[nextStep]
        return card.copy(
            mastery = mastery,
            intervalStep = nextStep,
            intervalDays = days,
            nextReviewDate = today.plusDays(days.toLong()).toString()
        )
    }

    val AI_SCENARIOS = listOf(
        AiScenarioPreset(
            id = "math1_socratic",
            subject = SubjectCode.MATH1,
            label = "数学一 · 苏格拉底渐进提示",
            shortLabel = "数一 · 苏格拉底",
            prompt = "我正在备考 2028 考研数学一（张宇30讲/36讲/1000题）。请看我上传的题目照片：严禁直接给最终答案，第一轮只给核心定理与第一步切入思路（不超过4句），并提一个引导问题等我追问。"
        ),
        AiScenarioPreset(
            id = "mech841_stepwise",
            subject = SubjectCode.MECH841,
            label = "841 机械原理 · 分步拆解",
            shortLabel = "841 · 分步拆解",
            prompt = "我正在备考西电机电 841 机械原理（孙桓第8/9版）。请看题目照片：先判定章节模块与易错点（复合铰链/局部自由度/虚约束/转化机构正负号），先只给出第一步作图规范或基础方程框架，暂不直接算完最后数值。"
        ),
        AiScenarioPreset(
            id = "english1_sentence",
            subject = SubjectCode.ENGLISH1,
            label = "英语一 · 长难句与逻辑精析",
            shortLabel = "英一 · 长难句精析",
            prompt = "我正在精刷考研英语一真题（黄皮书）。请划出句子主干并分层标出所有从句，指出高频熟词僻义与逻辑信号词，若含选项请逐项拆解干扰项设坑逻辑。"
        )
    )
}
