package com.kyanfocus.data

import android.content.Context
import android.content.SharedPreferences
import com.kyanfocus.domain.ActivePlanProfile
import com.kyanfocus.domain.KaoyanCalendar
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.domain.MistakeCard
import com.kyanfocus.domain.MobileTask
import com.kyanfocus.domain.PlanImporter
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.domain.SyncSettings
import com.kyanfocus.supervision.FocusLockManager
import com.kyanfocus.widget.KyanFocusWidgetProvider
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

/**
 * Offline-first + Bidirectional Supabase Sync repository for KyanFocus Android.
 * Shares persisted state synchronously with Home Screen AppWidgetProvider, AccessibilityService,
 * and SupabaseRealtimeClient (`user_plan_profiles`).
 */
class KyanRepository(private val context: Context) {

    private val prefs: SharedPreferences =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    var onLocalStateChanged: (() -> Unit)? = null

    private val _settings = MutableStateFlow(loadSettings())
    val settings: StateFlow<SyncSettings> = _settings.asStateFlow()

    private val _activePlan = MutableStateFlow(loadActivePlan())
    val activePlan: StateFlow<ActivePlanProfile> = _activePlan.asStateFlow()

    private val _tasks = MutableStateFlow(loadTasks())
    val tasks: StateFlow<List<MobileTask>> = _tasks.asStateFlow()

    private val _mistakes = MutableStateFlow(loadMistakes())
    val mistakes: StateFlow<List<MistakeCard>> = _mistakes.asStateFlow()

    private val _ringProgress = MutableStateFlow(loadRingProgress())
    val ringProgress: StateFlow<Triple<Float, Float, Float>> = _ringProgress.asStateFlow()

    private val _widgetCardIndex = MutableStateFlow(prefs.getInt(KEY_WIDGET_INDEX, 0))
    val widgetCardIndex: StateFlow<Int> = _widgetCardIndex.asStateFlow()

    private val _allowedLockPackages = MutableStateFlow(loadAllowedLockPackages())
    val allowedLockPackages: StateFlow<Set<String>> = _allowedLockPackages.asStateFlow()

    init {
        FocusLockManager.setUserAllowedPackages(_allowedLockPackages.value)
        FocusLockManager.setDndAutoLinkEnabled(_settings.value.dndAutoLink)
    }

    fun toggleAllowedLockPackage(packageName: String) {
        val current = _allowedLockPackages.value
        val next = if (current.contains(packageName)) current - packageName else current + packageName
        updateAllowedLockPackages(next)
    }

    fun updateAllowedLockPackages(next: Set<String>) {
        _allowedLockPackages.value = next
        FocusLockManager.setUserAllowedPackages(next)
        prefs.edit().putStringSet(KEY_ALLOWED_LOCK_PKGS, next).apply()
    }

    fun resetAllowedLockPackagesToDefault() {
        updateAllowedLockPackages(FocusLockManager.DEFAULT_STUDY_PACKAGES)
    }

    private fun loadAllowedLockPackages(): Set<String> {
        val saved = prefs.getStringSet(KEY_ALLOWED_LOCK_PKGS, null)
        return saved?.toSet() ?: FocusLockManager.DEFAULT_STUDY_PACKAGES
    }

    fun updateSettings(next: SyncSettings, triggerSync: Boolean = false) {
        _settings.value = next
        prefs.edit()
            .putString(KEY_GH_REPO, next.githubRepo.trim().ifBlank { "icts-hub/kyanfocus-data" })
            .putString(KEY_GH_TOKEN, next.githubToken.trim())
            .putString(KEY_GH_BRANCH, next.githubBranch.trim().ifBlank { "main" })
            .putString(KEY_PLAN_URL, next.subscribedPlanUrl.trim())
            .putString(KEY_SB_URL, next.supabaseUrl.trim())
            .putString(KEY_SB_KEY, next.supabaseAnonKey.trim())
            .putString(KEY_SB_USER, next.userId.trim())
            .putString(KEY_WEB_AI, next.webAiUrl.trim().ifBlank { "https://gemini.google.com/app" })
            .putString(KEY_OTA_MIRROR, next.otaMirrorPrefix.trim())
            .putString(KEY_THEME, next.themeOverride)
            .putString(KEY_SHELVED_UNTIL, next.shelvedUntilDate)
            .putInt(KEY_DAILY_QUOTA_MINS, next.dailyEntertainmentQuotaMinutes)
            .putBoolean(KEY_DND_AUTO_LINK, next.dndAutoLink)
            .putBoolean(KEY_FACE_DOWN_LOCK, next.faceDownAutoLock)
            .putBoolean(KEY_QUIZ_GATE, next.entertainmentQuizGate)
            .apply()
        FocusLockManager.setDndAutoLinkEnabled(next.dndAutoLink)
        KyanFocusWidgetProvider.refreshAll(context)
        if (triggerSync) onLocalStateChanged?.invoke()
    }

    fun applyImportedPlan(profile: ActivePlanProfile, newTasks: List<MobileTask>, pushToCloud: Boolean = true) {
        val stamped = profile.copy(
            syllabusJson = PlanImporter.buildPortableSyllabusJson(profile, newTasks),
            updatedAt = Instant.now().toString()
        )
        _activePlan.value = stamped
        saveActivePlan(stamped)
        _tasks.value = newTasks
        saveTasks(newTasks)
        recomputeRings(newTasks)
        KyanFocusWidgetProvider.refreshAll(context)
        if (pushToCloud) onLocalStateChanged?.invoke()
    }

    fun shelveForDays(days: Int) {
        val resumeDate = LocalDate.now().plusDays(days.toLong()).toString()
        updateSettings(_settings.value.copy(shelvedUntilDate = resumeDate), triggerSync = true)
    }

    fun resumeEarlyToday() {
        updateSettings(_settings.value.copy(shelvedUntilDate = ""), triggerSync = true)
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
        onLocalStateChanged?.invoke()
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
        onLocalStateChanged?.invoke()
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
        onLocalStateChanged?.invoke()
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

    /**
     * Build the exact `user_plan_profiles` JSON payload shared with Windows Desktop.
     */
    fun buildCloudPlanPayload(userId: String): JSONObject {
        val plan = _activePlan.value
        val today = LocalDate.now()
        val todayStr = today.toString()

        val syllabusObj = runCatching {
            JSONObject(PlanImporter.buildPortableSyllabusJson(plan, _tasks.value))
        }.getOrElse { JSONObject() }

        val shelvedArr = JSONArray()
        if (isCurrentlyShelved(today)) {
            val endDate = runCatching { LocalDate.parse(_settings.value.shelvedUntilDate).minusDays(1).toString() }
                .getOrDefault(todayStr)
            shelvedArr.put(
                JSONObject().apply {
                    put("start", todayStr)
                    put("end", endDate)
                    put("reason", "手机端搁置休战")
                }
            )
        }

        val completedObj = JSONObject()
        val actualToday = JSONObject().apply {
            put("math1", 0)
            put("mech841", 0)
            put("english1", 0)
            put("politics", 0)
        }
        _tasks.value.forEach { t ->
            if (t.completed) {
                completedObj.put(t.id, true)
                actualToday.put(t.subject.code, actualToday.optInt(t.subject.code, 0) + t.estimatedMinutes)
            }
        }
        val actualByDate = JSONObject().put(todayStr, actualToday)

        val mistakesArr = JSONArray()
        _mistakes.value.forEach { m ->
            mistakesArr.put(
                JSONObject().apply {
                    put("id", m.id)
                    put("subject", m.subject.code)
                    put("bookRef", m.bookRef)
                    put("pageNo", m.pageNo)
                    put("questionNo", m.questionNo)
                    put("coreInsight", m.coreInsight)
                    put("errorTags", JSONArray())
                    put("masteryLevel", m.mastery.code)
                    put("intervalStep", m.intervalStep)
                    put("intervalDays", m.intervalDays)
                    put("reviewCount", 1)
                    put("nextReviewDate", m.nextReviewDate)
                    put("archived", false)
                }
            )
        }

        return JSONObject().apply {
            put("user_id", userId)
            put("plan_id", plan.planId)
            put("plan_name", plan.planName)
            put("target_university", plan.targetUniversity)
            put("target_school", plan.targetSchool)
            put("start_date", plan.startDate)
            put("exam_date", plan.examDate)
            put("syllabus_json", syllabusObj)
            put("shelved_ranges", shelvedArr)
            put("overload_dates", JSONObject())
            put("completed_task_ids", completedObj)
            put("actual_minutes_by_date", actualByDate)
            put("mistakes_snapshot", mistakesArr)
            put("updated_by", "android")
            put("updated_at", Instant.now().toString())
        }
    }

    /**
     * Apply incoming `user_plan_profiles` snapshot synced live from Windows Desktop.
     */
    fun applyRemotePlanProfile(row: JSONObject) {
        runCatching {
            val sylObj = row.optJSONObject("syllabus_json")
            val parsed = if (sylObj != null) PlanImporter.parseJsonSyllabus(sylObj.toString()) else null
            if (parsed is com.kyanfocus.domain.PlanImportResult.Success) {
                val syncedProfile = parsed.profile.copy(
                    planId = row.optString("plan_id", parsed.profile.planId),
                    planName = row.optString("plan_name", parsed.profile.planName),
                    targetUniversity = row.optString("target_university", parsed.profile.targetUniversity),
                    targetSchool = row.optString("target_school", parsed.profile.targetSchool),
                    startDate = row.optString("start_date", parsed.profile.startDate),
                    examDate = row.optString("exam_date", parsed.profile.examDate),
                    updatedAt = row.optString("updated_at", Instant.now().toString())
                )
                val completedMap = row.optJSONObject("completed_task_ids")
                val mergedTasks = parsed.tasks.map { t ->
                    t.copy(completed = completedMap?.optBoolean(t.id, t.completed) ?: t.completed)
                }
                applyImportedPlan(syncedProfile, mergedTasks, pushToCloud = false)
            }

            // Sync shelved pause windows from Desktop
            val shelvedArr = row.optJSONArray("shelved_ranges")
            val today = LocalDate.now()
            var resumeUntil = ""
            if (shelvedArr != null) {
                for (i in 0 until shelvedArr.length()) {
                    val r = shelvedArr.optJSONObject(i) ?: continue
                    val start = runCatching { LocalDate.parse(r.optString("start")) }.getOrNull() ?: continue
                    val end = runCatching { LocalDate.parse(r.optString("end")) }.getOrNull() ?: continue
                    if (!today.isBefore(start) && !today.isAfter(end)) {
                        resumeUntil = end.plusDays(1).toString()
                        break
                    }
                }
            }
            if (resumeUntil != _settings.value.shelvedUntilDate) {
                updateSettings(_settings.value.copy(shelvedUntilDate = resumeUntil), triggerSync = false)
            }

            // Sync Ebbinghaus mistake cards from Desktop
            val mArr = row.optJSONArray("mistakes_snapshot")
            if (mArr != null && mArr.length() > 0) {
                val syncedMistakes = (0 until mArr.length()).mapNotNull { i ->
                    val o = mArr.optJSONObject(i) ?: return@mapNotNull null
                    MistakeCard(
                        id = o.optString("id", "mc-sync-$i"),
                        subject = SubjectCode.fromCode(o.optString("subject")),
                        bookRef = o.optString("bookRef", "错题卡"),
                        pageNo = o.optString("pageNo", ""),
                        questionNo = o.optString("questionNo", ""),
                        coreInsight = o.optString("coreInsight", ""),
                        mastery = MasteryLevel.entries.firstOrNull { it.code == o.optString("masteryLevel") }
                            ?: MasteryLevel.FUZZY,
                        intervalStep = o.optInt("intervalStep", 1),
                        intervalDays = o.optInt("intervalDays", 3),
                        nextReviewDate = o.optString("nextReviewDate", LocalDate.now().toString())
                    )
                }
                if (syncedMistakes.isNotEmpty()) {
                    _mistakes.value = syncedMistakes
                    saveMistakes(syncedMistakes)
                }
            }

            // Update 3-ring ratios from today's actual_minutes_by_date if present
            val actualToday = row.optJSONObject("actual_minutes_by_date")?.optJSONObject(today.toString())
            if (actualToday != null) {
                val mPct = (actualToday.optInt("math1", 0) / 150f).coerceIn(0f, 1f)
                val pPct = (actualToday.optInt("mech841", 0) / 60f).coerceIn(0f, 1f)
                val ePct = (actualToday.optInt("english1", 0) / 60f).coerceIn(0f, 1f)
                if (mPct > 0f || pPct > 0f || ePct > 0f) {
                    _ringProgress.value = Triple(mPct, pPct, ePct)
                    prefs.edit()
                        .putFloat(KEY_RING_MATH, mPct)
                        .putFloat(KEY_RING_MECH, pPct)
                        .putFloat(KEY_RING_ENG, ePct)
                        .apply()
                }
            }

            KyanFocusWidgetProvider.refreshAll(context)
        }
    }

    private fun recomputeRings(tasks: List<MobileTask>) {
        fun ratio(subj: SubjectCode): Float {
            val all = tasks.filter { it.subject == subj }
            if (all.isEmpty()) return 0f
            val done = all.filter { it.completed }.sumOf { it.estimatedMinutes }
            val total = all.sumOf { it.estimatedMinutes }.coerceAtLeast(1)
            return (done.toFloat() / total.toFloat()).coerceIn(0f, 1f)
        }
        val actual = Triple(ratio(SubjectCode.MATH1), ratio(SubjectCode.MECH841), ratio(SubjectCode.ENGLISH1))
        _ringProgress.value = actual
        prefs.edit()
            .putFloat(KEY_RING_MATH, actual.first)
            .putFloat(KEY_RING_MECH, actual.second)
            .putFloat(KEY_RING_ENG, actual.third)
            .apply()
    }

    private fun loadActivePlan(): ActivePlanProfile {
        val raw = prefs.getString(KEY_ACTIVE_PLAN_JSON, null) ?: return ActivePlanProfile()
        return runCatching {
            val o = JSONObject(raw)
            ActivePlanProfile(
                planId = o.optString("planId", "xidian-841-2028"),
                planName = o.optString("planName", "西电机电 2028 · 841 机械原理"),
                targetUniversity = o.optString("targetUniversity", "西安电子科技大学"),
                targetSchool = o.optString("targetSchool", "机电工程学院"),
                startDate = o.optString("startDate", "2026-12-24"),
                examDate = o.optString("examDate", "2027-12-20"),
                math1Name = o.optString("math1Name", "数学一"),
                mech841Name = o.optString("mech841Name", "841 机械原理"),
                english1Name = o.optString("english1Name", "英语一"),
                politicsName = o.optString("politicsName", "思想政治理论"),
                syllabusJson = o.optString("syllabusJson", ""),
                updatedAt = o.optString("updatedAt", "")
            )
        }.getOrElse { ActivePlanProfile() }
    }

    private fun saveActivePlan(plan: ActivePlanProfile) {
        val o = JSONObject().apply {
            put("planId", plan.planId)
            put("planName", plan.planName)
            put("targetUniversity", plan.targetUniversity)
            put("targetSchool", plan.targetSchool)
            put("startDate", plan.startDate)
            put("examDate", plan.examDate)
            put("math1Name", plan.math1Name)
            put("mech841Name", plan.mech841Name)
            put("english1Name", plan.english1Name)
            put("politicsName", plan.politicsName)
            put("syllabusJson", plan.syllabusJson)
            put("updatedAt", plan.updatedAt)
        }
        prefs.edit().putString(KEY_ACTIVE_PLAN_JSON, o.toString()).apply()
    }

    private fun loadSettings(): SyncSettings = SyncSettings(
        githubRepo = prefs.getString(KEY_GH_REPO, "icts-hub/kyanfocus-data") ?: "icts-hub/kyanfocus-data",
        githubToken = prefs.getString(KEY_GH_TOKEN, "") ?: "",
        githubBranch = prefs.getString(KEY_GH_BRANCH, "main") ?: "main",
        subscribedPlanUrl = prefs.getString(KEY_PLAN_URL, "") ?: "",
        supabaseUrl = prefs.getString(KEY_SB_URL, "") ?: "",
        supabaseAnonKey = prefs.getString(KEY_SB_KEY, "") ?: "",
        userId = prefs.getString(KEY_SB_USER, "") ?: "",
        webAiUrl = prefs.getString(KEY_WEB_AI, "https://gemini.google.com/app") ?: "https://gemini.google.com/app",
        otaMirrorPrefix = prefs.getString(KEY_OTA_MIRROR, "") ?: "",
        themeOverride = prefs.getString(KEY_THEME, "system") ?: "system",
        shelvedUntilDate = prefs.getString(KEY_SHELVED_UNTIL, "") ?: "",
        dailyEntertainmentQuotaMinutes = prefs.getInt(KEY_DAILY_QUOTA_MINS, 30),
        dndAutoLink = prefs.getBoolean(KEY_DND_AUTO_LINK, false),
        faceDownAutoLock = prefs.getBoolean(KEY_FACE_DOWN_LOCK, false),
        entertainmentQuizGate = prefs.getBoolean(KEY_QUIZ_GATE, true)
    )

    private fun loadRingProgress(): Triple<Float, Float, Float> = Triple(
        prefs.getFloat(KEY_RING_MATH, 0.78f),
        prefs.getFloat(KEY_RING_MECH, 0.65f),
        prefs.getFloat(KEY_RING_ENG, 1.0f)
    )

    private fun loadTasks(): List<MobileTask> {
        val raw = prefs.getString(KEY_TASKS_JSON, null) ?: return PlanImporter.BUILTIN_TEMPLATES.first().starterTasks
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
        }.getOrElse { PlanImporter.BUILTIN_TEMPLATES.first().starterTasks }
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
            )
        )
    }

    companion object {
        private const val PREFS_NAME = "kyanfocus_android_store"
        private const val KEY_ACTIVE_PLAN_JSON = "active_plan_json"
        private const val KEY_GH_REPO = "gh_repo"
        private const val KEY_GH_TOKEN = "gh_token"
        private const val KEY_GH_BRANCH = "gh_branch"
        private const val KEY_PLAN_URL = "subscribed_plan_url"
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
        private const val KEY_ALLOWED_LOCK_PKGS = "allowed_lock_pkgs"
        private const val KEY_DAILY_QUOTA_MINS = "daily_ent_quota_mins"
        private const val KEY_DND_AUTO_LINK = "dnd_auto_link"
        private const val KEY_FACE_DOWN_LOCK = "face_down_auto_lock"
        private const val KEY_QUIZ_GATE = "entertainment_quiz_gate"
    }
}
