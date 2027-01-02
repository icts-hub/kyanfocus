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

data class ActivePlanProfile(
    val planId: String = "xidian-841-2028",
    val planName: String = "西电机电 2028 · 841 机械原理",
    val targetUniversity: String = "西安电子科技大学",
    val targetSchool: String = "机电工程学院",
    val startDate: String = "2026-12-24",
    val examDate: String = "2027-12-20",
    val math1Name: String = "数学一",
    val mech841Name: String = "841 机械原理",
    val english1Name: String = "英语一",
    val politicsName: String = "思想政治理论",
    val syllabusJson: String = "",
    val updatedAt: String = ""
) {
    fun subjectName(code: SubjectCode): String = when (code) {
        SubjectCode.MATH1 -> math1Name
        SubjectCode.MECH841 -> mech841Name
        SubjectCode.ENGLISH1 -> english1Name
        SubjectCode.POLITICS -> politicsName
    }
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
    val errorCause: String = "",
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

data class IncomingSharePayload(
    val text: String? = null,
    val subjectTitle: String? = null,
    val imageUri: android.net.Uri? = null,
    val sourceAppLabel: String? = null,
    val fromProcessText: Boolean = false
)

data class SyncSettings(
    val githubRepo: String = "icts-hub/kyanfocus-data",
    val githubToken: String = "",
    val githubBranch: String = "main",
    val subscribedPlanUrl: String = "",
    val supabaseUrl: String = "",
    val supabaseAnonKey: String = "",
    val userId: String = "",
    val webAiUrl: String = "https://gemini.google.com/app",
    val otaMirrorPrefix: String = "",
    val themeOverride: String = "system", // "system" | "light" | "dark"
    val shelvedUntilDate: String = "",
    val dailyEntertainmentQuotaMinutes: Int = 30, // 0 = disabled
    val dndAutoLink: Boolean = false,
    val faceDownAutoLock: Boolean = false,
    val entertainmentQuizGate: Boolean = true,
    val autoVocabCheckinMinutes: Int = 15 // 0 = disabled; 墨墨/不背/扇贝/欧路达标自动消环
) {
    fun isGitHubSyncReady(): Boolean =
        githubRepo.trim().contains("/") && githubToken.trim().length >= 8
}

data class FocusLockState(
    val isLocked: Boolean = false,
    val origin: String = "mobile", // "desktop_win" | "mobile"
    val subject: SubjectCode = SubjectCode.MATH1,
    val taskTitle: String = "KyanFocus 考研专注中",
    val remainingSeconds: Int = 0,
    val sessionId: String? = null,
    val blockedSwitchCount: Int = 0
)

object KaoyanCalendar {
    val START_DATE: LocalDate = LocalDate.of(2026, 12, 24)
    val EXAM_DATE: LocalDate = LocalDate.of(2027, 12, 20)
    val EBBINGHAUS_INTERVALS = intArrayOf(1, 3, 7, 15, 30)

    fun parseDateOr(iso: String?, fallback: LocalDate): LocalDate =
        runCatching { if (iso.isNullOrBlank()) fallback else LocalDate.parse(iso.trim()) }
            .getOrDefault(fallback)

    fun daysUntilExam(today: LocalDate = LocalDate.now(), examDateIso: String? = null): Long {
        val target = parseDateOr(examDateIso, EXAM_DATE)
        return ChronoUnit.DAYS.between(today, target).coerceAtLeast(0)
    }

    fun studyDayIndex(
        today: LocalDate = LocalDate.now(),
        startDateIso: String? = null,
        examDateIso: String? = null
    ): Int {
        val start = parseDateOr(startDateIso, START_DATE)
        val exam = parseDateOr(examDateIso, EXAM_DATE)
        val total = ChronoUnit.DAYS.between(start, exam).toInt().coerceAtLeast(1)
        val diff = ChronoUnit.DAYS.between(start, today).toInt()
        return if (diff < 0) 0 else (diff + 1).coerceAtMost(total)
    }

    fun currentPhaseName(
        today: LocalDate = LocalDate.now(),
        startDateIso: String? = null,
        examDateIso: String? = null
    ): String {
        val start = parseDateOr(startDateIso, START_DATE)
        val exam = parseDateOr(examDateIso, EXAM_DATE)
        if (today.isBefore(start)) return "考前预热"
        if (start == START_DATE && exam == EXAM_DATE) {
            return when {
                today.isBefore(LocalDate.of(2027, 7, 1)) -> "基础期"
                today.isBefore(LocalDate.of(2027, 10, 1)) -> "强化期"
                today.isBefore(LocalDate.of(2027, 12, 1)) -> "真题期"
                else -> "冲刺期"
            }
        }
        val total = ChronoUnit.DAYS.between(start, exam).coerceAtLeast(1)
        val elapsed = ChronoUnit.DAYS.between(start, today).coerceIn(0, total)
        val ratio = elapsed.toDouble() / total.toDouble()
        return when {
            ratio < 0.52 -> "基础期"
            ratio < 0.78 -> "强化期"
            ratio < 0.94 -> "真题期"
            else -> "冲刺期"
        }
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
            label = "主科 / 数学 · 苏格拉底渐进提示",
            shortLabel = "数学 · 苏格拉底",
            prompt = "我正在备考考研数学。请看我上传的题目照片：严禁直接给最终答案，第一轮只给核心定理与第一步切入思路（不超过4句），并提一个引导问题等我追问。"
        ),
        AiScenarioPreset(
            id = "mech841_stepwise",
            subject = SubjectCode.MECH841,
            label = "专业课 · 分步拆解引导",
            shortLabel = "专业课 · 分步拆解",
            prompt = "我正在备考考研专业课。请看题目照片：先判定题目所属核心模块与常见易错陷阱，先只给出第一步作图规范/伪代码或基础方程框架，暂不直接算完最后数值，等我核对再推下一步。"
        ),
        AiScenarioPreset(
            id = "english1_sentence",
            subject = SubjectCode.ENGLISH1,
            label = "外语 / 英语 · 长难句与逻辑精析",
            shortLabel = "英语 · 长难句精析",
            prompt = "我正在精刷考研英语真题。请划出句子主干并分层标出所有从句，指出高频熟词僻义与逻辑信号词，若含选项请逐项拆解干扰项设坑逻辑。"
        ),
        AiScenarioPreset(
            id = "handwriting_audit",
            subject = SubjectCode.MATH1,
            label = "草稿纸 · 逐行纠错批改",
            shortLabel = "草稿逐行批改",
            prompt = "请逐行检查我拍的手写草稿推导或 841 作图过程：严禁直接重算整题或给最终答案，只指出从第几行开始逻辑、符号、公式或画图出错，并归类错因（思路断层/审题漏条件/计算手滑/公式记混）。"
        )
    )
}
