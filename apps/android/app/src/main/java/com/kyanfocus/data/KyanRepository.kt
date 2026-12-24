package com.kyanfocus.data

import android.content.Context
import android.content.SharedPreferences
import com.kyanfocus.domain.KaoyanCalendar
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.domain.MistakeCard
import com.kyanfocus.domain.MobileTask
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.domain.SyncSettings
import com.kyanfocus.widget.KyanFocusWidgetProvider
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.util.UUID

/**
 * Offline-first local repository for KyanFocus Android.
 * Shares persisted state synchronously with Home Screen AppWidgetProvider and AccessibilityService.
 */
class KyanRepository(private val context: Context) {

    private val prefs: SharedPreferences =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    private val _settings = MutableStateFlow(loadSettings())
    val settings: StateFlow<SyncSettings> = _settings.asStateFlow()

    private val _tasks = MutableStateFlow(loadTasks())
    val tasks: StateFlow<List<MobileTask>> = _tasks.asStateFlow()

    private val _mistakes = MutableStateFlow(loadMistakes())
    val mistakes: StateFlow<List<MistakeCard>> = _mistakes.asStateFlow()

    private val _ringProgress = MutableStateFlow(loadRingProgress())
    val ringProgress: StateFlow<Triple<Float, Float, Float>> = _ringProgress.asStateFlow()

    private val _widgetCardIndex = MutableStateFlow(prefs.getInt(KEY_WIDGET_INDEX, 0))
    val widgetCardIndex: StateFlow<Int> = _widgetCardIndex.asStateFlow()

    fun updateSettings(next: SyncSettings) {
        _settings.value = next
        prefs.edit()
            .putString(KEY_SB_URL, next.supabaseUrl.trim())
            .putString(KEY_SB_KEY, next.supabaseAnonKey.trim())
            .putString(KEY_SB_USER, next.userId.trim())
            .putString(KEY_WEB_AI, next.webAiUrl.trim().ifBlank { "https://gemini.google.com/app" })
            .putString(KEY_OTA_MIRROR, next.otaMirrorPrefix.trim())
            .putString(KEY_THEME, next.themeOverride)
            .putString(KEY_SHELVED_UNTIL, next.shelvedUntilDate)
            .apply()
        KyanFocusWidgetProvider.refreshAll(context)
    }

    fun shelveForDays(days: Int) {
        val resumeDate = LocalDate.now().plusDays(days.toLong()).toString()
        updateSettings(_settings.value.copy(shelvedUntilDate = resumeDate))
    }

    fun resumeEarlyToday() {
        updateSettings(_settings.value.copy(shelvedUntilDate = ""))
    }

    fun isCurrentlyShelved(today: LocalDate = LocalDate.now()): Boolean {
        val until = _settings.value.shelvedUntilDate
        if (until.isBlank()) return false
        return runCatching { today.isBefore(LocalDate.parse(until)) }.getOrDefault(false)
    }

    fun toggleTaskComplete(taskId: String) {
        val next = _tasks.value.map { t ->
            if (t.id == taskId) t.copy(completed = !t.completed) else t
        }
        _tasks.value = next
        saveTasks(next)
        recomputeRings(next)
        KyanFocusWidgetProvider.refreshAll(context)
    }

    fun addMistake(
        subject: SubjectCode,
        bookRef: String,
        pageNo: String,
        questionNo: String,
        coreInsight: String,
        mastery: MasteryLevel,
        photoUri: String? = null
    ): MistakeCard {
        val today = LocalDate.now()
        val initialDays = when (mastery) {
            MasteryLevel.FORGOT -> 1
            MasteryLevel.FUZZY -> 3
            MasteryLevel.MASTERED -> 7
        }
        val initialStep = when (mastery) {
            MasteryLevel.FORGOT -> 0
            MasteryLevel.FUZZY -> 1
            MasteryLevel.MASTERED -> 2
        }
        val card = MistakeCard(
            id = "mc-${UUID.randomUUID()}",
            subject = subject,
            bookRef = bookRef.ifBlank { "拍照速记错题" },
            pageNo = pageNo,
            questionNo = questionNo,
            coreInsight = coreInsight.ifBlank { "待整理核心思路" },
            photoUri = photoUri,
            mastery = mastery,
            intervalStep = initialStep,
            intervalDays = initialDays,
            nextReviewDate = today.plusDays(initialDays.toLong()).toString()
        )
        val updated = listOf(card) + _mistakes.value
        _mistakes.value = updated
        saveMistakes(updated)
        KyanFocusWidgetProvider.refreshAll(context)
        return card
    }

    fun gradeMistake(cardId: String, mastery: MasteryLevel): MistakeCard? {
        var updatedCard: MistakeCard? = null
        val next = _mistakes.value.map { c ->
            if (c.id == cardId) {
                KaoyanCalendar.nextMistakeSchedule(c, mastery).also { updatedCard = it }
            } else c
        }
        _mistakes.value = next
        saveMistakes(next)
        KyanFocusWidgetProvider.refreshAll(context)
        return updatedCard
    }

    fun dueMistakes(today: LocalDate = LocalDate.now()): List<MistakeCard> {
        val todayStr = today.toString()
        return _mistakes.value.filter { it.nextReviewDate <= todayStr }
    }

    fun cycleWidgetCard() {
        val pool = dueMistakes().ifEmpty { _mistakes.value }.take(3)
        val nextIdx = if (pool.isEmpty()) 0 else (_widgetCardIndex.value + 1) % pool.size
        _widgetCardIndex.value = nextIdx
        prefs.edit().putInt(KEY_WIDGET_INDEX, nextIdx).apply()
        KyanFocusWidgetProvider.refreshAll(context)
    }

    private fun recomputeRings(tasks: List<MobileTask>) {
        fun ratio(subj: SubjectCode): Float {
            val all = tasks.filter { it.subject == subj }
            if (all.isEmpty()) return 0f
            val done = all.filter { it.completed }.sumOf { it.estimatedMinutes }
            val total = all.sumOf { it.estimatedMinutes }.coerceAtLeast(1)
            return (done.toFloat() / total.toFloat()).coerceIn(0f, 1f)
        }
        val triple = Triple(
            ratio(SubjectCode.MATH1).coerceAtLeast(0.72f.takeIf { tasks.firstOrNull()?.completed == false } ?: ratio(SubjectCode.MATH1)),
            ratio(SubjectCode.MECH841),
            ratio(SubjectCode.ENGLISH1)
        )
        val actual = Triple(ratio(SubjectCode.MATH1), ratio(SubjectCode.MECH841), ratio(SubjectCode.ENGLISH1))
        val chosen = if (actual == Triple(0f, 0f, 0f)) triple else actual
        _ringProgress.value = chosen
        prefs.edit()
            .putFloat(KEY_RING_MATH, chosen.first)
            .putFloat(KEY_RING_MECH, chosen.second)
            .putFloat(KEY_RING_ENG, chosen.third)
            .apply()
    }

    private fun loadSettings(): SyncSettings = SyncSettings(
        supabaseUrl = prefs.getString(KEY_SB_URL, "") ?: "",
        supabaseAnonKey = prefs.getString(KEY_SB_KEY, "") ?: "",
        userId = prefs.getString(KEY_SB_USER, "") ?: "",
        webAiUrl = prefs.getString(KEY_WEB_AI, "https://gemini.google.com/app") ?: "https://gemini.google.com/app",
        otaMirrorPrefix = prefs.getString(KEY_OTA_MIRROR, "") ?: "",
        themeOverride = prefs.getString(KEY_THEME, "system") ?: "system",
        shelvedUntilDate = prefs.getString(KEY_SHELVED_UNTIL, "") ?: ""
    )

    private fun loadRingProgress(): Triple<Float, Float, Float> = Triple(
        prefs.getFloat(KEY_RING_MATH, 0.78f),
        prefs.getFloat(KEY_RING_MECH, 0.65f),
        prefs.getFloat(KEY_RING_ENG, 1.0f)
    )

    private fun loadTasks(): List<MobileTask> {
        val raw = prefs.getString(KEY_TASKS_JSON, null) ?: return defaultSeedTasks()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                MobileTask(
                    id = o.getString("id"),
                    subject = SubjectCode.fromCode(o.getString("subject")),
                    title = o.getString("title"),
                    sourceRef = o.optString("sourceRef", ""),
                    slot = o.optString("slot", "09:00"),
                    estimatedMinutes = o.optInt("estimatedMinutes", 60),
                    completed = o.optBoolean("completed", false)
                )
            }
        }.getOrElse { defaultSeedTasks() }
    }

    private fun saveTasks(tasks: List<MobileTask>) {
        val arr = JSONArray()
        tasks.forEach { t ->
            arr.put(
                JSONObject().apply {
                    put("id", t.id)
                    put("subject", t.subject.code)
                    put("title", t.title)
                    put("sourceRef", t.sourceRef)
                    put("slot", t.slot)
                    put("estimatedMinutes", t.estimatedMinutes)
                    put("completed", t.completed)
                }
            )
        }
        prefs.edit().putString(KEY_TASKS_JSON, arr.toString()).apply()
    }

    private fun loadMistakes(): List<MistakeCard> {
        val raw = prefs.getString(KEY_MISTAKES_JSON, null) ?: return defaultSeedMistakes()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                MistakeCard(
                    id = o.getString("id"),
                    subject = SubjectCode.fromCode(o.getString("subject")),
                    bookRef = o.getString("bookRef"),
                    pageNo = o.optString("pageNo", ""),
                    questionNo = o.optString("questionNo", ""),
                    coreInsight = o.optString("coreInsight", ""),
                    photoUri = o.optString("photoUri", "").ifBlank { null },
                    mastery = MasteryLevel.entries.firstOrNull { it.code == o.optString("mastery") }
                        ?: MasteryLevel.FUZZY,
                    intervalStep = o.optInt("intervalStep", 1),
                    intervalDays = o.optInt("intervalDays", 3),
                    nextReviewDate = o.optString("nextReviewDate", LocalDate.now().toString())
                )
            }
        }.getOrElse { defaultSeedMistakes() }
    }

    private fun saveMistakes(cards: List<MistakeCard>) {
        val arr = JSONArray()
        cards.forEach { c ->
            arr.put(
                JSONObject().apply {
                    put("id", c.id)
                    put("subject", c.subject.code)
                    put("bookRef", c.bookRef)
                    put("pageNo", c.pageNo)
                    put("questionNo", c.questionNo)
                    put("coreInsight", c.coreInsight)
                    put("photoUri", c.photoUri ?: "")
                    put("mastery", c.mastery.code)
                    put("intervalStep", c.intervalStep)
                    put("intervalDays", c.intervalDays)
                    put("nextReviewDate", c.nextReviewDate)
                }
            )
        }
        prefs.edit().putString(KEY_MISTAKES_JSON, arr.toString()).apply()
    }

    private fun defaultSeedTasks(): List<MobileTask> = listOf(
        MobileTask(
            id = "mob-t-1",
            subject = SubjectCode.MATH1,
            title = "第1讲 函数极限与连续 · 听课精讲 + 1000题 A组",
            sourceRef = "张宇基础30讲 · 高数第1讲",
            slot = "08:30",
            estimatedMinutes = 150,
            completed = false
        ),
        MobileTask(
            id = "mob-t-2",
            subject = SubjectCode.MECH841,
            title = "第2章 机构结构分析与自由度 · 虚约束核对",
            sourceRef = "孙桓《机械原理》第9版",
            slot = "14:30",
            estimatedMinutes = 50,
            completed = false
        ),
        MobileTask(
            id = "mob-t-3",
            subject = SubjectCode.ENGLISH1,
            title = "红宝书核心词循环 60 词 + 拆解长难句 2 句",
            sourceRef = "红宝书 / 墨墨 + 黄皮书长难句",
            slot = "19:00",
            estimatedMinutes = 60,
            completed = true
        )
    )

    private fun defaultSeedMistakes(): List<MistakeCard> {
        val today = LocalDate.now().toString()
        return listOf(
            MistakeCard(
                id = "mc-android-1",
                subject = SubjectCode.MATH1,
                bookRef = "张宇1000题 A组",
                pageNo = "14",
                questionNo = "1.8",
                coreInsight = "先等价无穷小替换分母，确认 0/0 型且导数极限存在后再用洛必达。",
                mastery = MasteryLevel.FUZZY,
                intervalStep = 1,
                intervalDays = 3,
                nextReviewDate = today
            ),
            MistakeCard(
                id = "mc-android-2",
                subject = SubjectCode.MECH841,
                bookRef = "孙桓《机械原理》第9版",
                pageNo = "28",
                questionNo = "2-6",
                coreInsight = "平行四边形对称连杆含 1 处虚约束，滚子处含 1 处局部自由度，需剔除。",
                mastery = MasteryLevel.FORGOT,
                intervalStep = 0,
                intervalDays = 1,
                nextReviewDate = today
            ),
            MistakeCard(
                id = "mc-android-3",
                subject = SubjectCode.ENGLISH1,
                bookRef = "黄皮书 2015 Text 2",
                pageNo = "62",
                questionNo = "Q28",
                coreInsight = "注意 while 引导让步而非并列；干扰项偷换主语范围。",
                mastery = MasteryLevel.FUZZY,
                intervalStep = 1,
                intervalDays = 3,
                nextReviewDate = today
            )
        )
    }

    companion object {
        private const val PREFS_NAME = "kyanfocus_android_store"
        private const val KEY_SB_URL = "sb_url"
        private const val KEY_SB_KEY = "sb_key"
        private const val KEY_SB_USER = "sb_user"
        private const val KEY_WEB_AI = "web_ai_url"
        private const val KEY_OTA_MIRROR = "ota_mirror"
        private const val KEY_THEME = "theme_override"
        private const val KEY_SHELVED_UNTIL = "shelved_until"
        private const val KEY_TASKS_JSON = "tasks_json"
        private const val KEY_MISTAKES_JSON = "mistakes_json"
        private const val KEY_RING_MATH = "ring_math"
        private const val KEY_RING_MECH = "ring_mech"
        private const val KEY_RING_ENG = "ring_eng"
        private const val KEY_WIDGET_INDEX = "widget_card_idx"
    }
}
