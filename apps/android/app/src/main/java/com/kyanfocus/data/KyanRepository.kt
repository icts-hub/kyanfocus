package com.kyanfocus.data

import android.content.Context
import android.content.SharedPreferences
import com.kyanfocus.domain.ActivePlanProfile
import com.kyanfocus.domain.ContextVocabRecord
import com.kyanfocus.domain.FeynmanNoteMobile
import com.kyanfocus.domain.KaoyanCalendar
import com.kyanfocus.domain.MasteryLevel
import com.kyanfocus.domain.MistakeCard
import com.kyanfocus.domain.MobileFocusSession
import com.kyanfocus.domain.MobileTask
import com.kyanfocus.domain.MobileVocabPassage
import com.kyanfocus.domain.MockExamRecordMobile
import com.kyanfocus.domain.PlanImporter
import com.kyanfocus.domain.SubjectCode
import com.kyanfocus.domain.SyncSettings
import com.kyanfocus.domain.VocabPassagesMobile
import com.kyanfocus.supervision.AicyNotificationHelper
import com.kyanfocus.supervision.FocusLockManager
import com.kyanfocus.supervision.StudyAppCategory
import com.kyanfocus.supervision.StudyAppTracker
import com.kyanfocus.supervision.StudyAppUsageSnapshot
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

    // v2.2 True Bidirectional Sync State (Context Vocab, Custom Articles, Feynman, Mock Logs, Mobile Sessions)
    private val _contextVocabCards = MutableStateFlow(loadContextVocab())
    val contextVocabCards: StateFlow<List<ContextVocabRecord>> = _contextVocabCards.asStateFlow()

    private val _customPassages = MutableStateFlow(loadCustomPassages())
    val customPassages: StateFlow<List<MobileVocabPassage>> = _customPassages.asStateFlow()

    private val _completedPassageDates = MutableStateFlow(loadCompletedPassages())
    val completedPassageDates: StateFlow<Map<String, String>> = _completedPassageDates.asStateFlow()

    private val _feynmanNotes = MutableStateFlow(loadFeynmanNotes())
    val feynmanNotes: StateFlow<List<FeynmanNoteMobile>> = _feynmanNotes.asStateFlow()

    private val _mockExamLogs = MutableStateFlow(loadMockExamLogs())
    val mockExamLogs: StateFlow<List<MockExamRecordMobile>> = _mockExamLogs.asStateFlow()

    private val _mobileSessions = MutableStateFlow(loadMobileSessions())
    val mobileSessions: StateFlow<List<MobileFocusSession>> = _mobileSessions.asStateFlow()

    private val _studyAppUsage = MutableStateFlow(
        StudyAppUsageSnapshot(
            dateIso = LocalDate.now().toString(),
            hasPermission = false,
            vocabSeconds = 0L,
            readingSeconds = 0L,
            thresholdMinutes = _settings.value.autoVocabCheckinMinutes,
            appBreakdown = emptyList()
        )
    )
    val studyAppUsage: StateFlow<StudyAppUsageSnapshot> = _studyAppUsage.asStateFlow()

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
            .putInt(KEY_AUTO_VOCAB_MINS, next.autoVocabCheckinMinutes)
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
            errorCause = "",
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

    fun gradeVocabWord(
        word: String,
        familiarMeaning: String,
        examMeaning: String,
        example: String,
        logicTip: String,
        mastery: MasteryLevel
    ) {
        val clean = word.trim()
        if (clean.isEmpty()) return
        val today = LocalDate.now()
        val existing = _contextVocabCards.value.firstOrNull { it.word.equals(clean, ignoreCase = true) }
        val nextList = if (existing != null) {
            val nextStep = when (mastery) {
                MasteryLevel.FORGOT -> 0
                MasteryLevel.FUZZY -> existing.intervalStep.coerceAtLeast(1)
                MasteryLevel.MASTERED -> (existing.intervalStep + 1).coerceAtMost(KaoyanCalendar.EBBINGHAUS_INTERVALS.lastIndex)
            }
            val days = KaoyanCalendar.EBBINGHAUS_INTERVALS[nextStep]
            _contextVocabCards.value.map { c ->
                if (c.id == existing.id) {
                    c.copy(
                        mastery = mastery,
                        intervalStep = nextStep,
                        intervalDays = days,
                        reviewCount = c.reviewCount + 1,
                        lastReviewedDate = today.toString(),
                        nextReviewDate = today.plusDays(days.toLong()).toString()
                    )
                } else c
            }
        } else {
            val initialStep = when (mastery) {
                MasteryLevel.FORGOT -> 0
                MasteryLevel.FUZZY -> 1
                MasteryLevel.MASTERED -> 2
            }
            val days = KaoyanCalendar.EBBINGHAUS_INTERVALS[initialStep]
            val created = ContextVocabRecord(
                id = "ev-${UUID.randomUUID()}",
                word = clean,
                familiarMeaning = familiarMeaning.ifBlank { "文章摘录" },
                examMeaning = examMeaning.ifBlank { "语境考义" },
                example = example,
                logicTip = logicTip,
                mastery = mastery,
                intervalStep = initialStep,
                intervalDays = days,
                reviewCount = 1,
                lastReviewedDate = today.toString(),
                nextReviewDate = today.plusDays(days.toLong()).toString()
            )
            listOf(created) + _contextVocabCards.value
        }
        _contextVocabCards.value = nextList
        saveContextVocab(nextList)
        onLocalStateChanged?.invoke()
    }

    fun addCustomPassage(passage: MobileVocabPassage) {
        val next = listOf(passage) + _customPassages.value.filterNot { it.id == passage.id }
        _customPassages.value = next
        saveCustomPassages(next)
        onLocalStateChanged?.invoke()
    }

    fun completeVocabPassage(passage: MobileVocabPassage) {
        val today = LocalDate.now().toString()
        val nextCompleted = _completedPassageDates.value + (passage.id to today)
        _completedPassageDates.value = nextCompleted
        saveCompletedPassages(nextCompleted)
        recordCompletedMobileFocus(
            subject = SubjectCode.ENGLISH1,
            taskTitle = "以文记词 · ${passage.zhTitle}",
            minutes = passage.estimatedMinutes.coerceAtLeast(3)
        )
    }

    fun recordCompletedMobileFocus(subject: SubjectCode, taskTitle: String, minutes: Int) {
        val nowIso = Instant.now().toString()
        val today = LocalDate.now().toString()
        val mins = minutes.coerceAtLeast(1)
        val rec = MobileFocusSession(
            id = "fs-mob-${UUID.randomUUID()}",
            taskTitle = taskTitle,
            planDate = today,
            subject = subject,
            mode = "standard",
            activityType = "practice",
            plannedMinutes = mins,
            actualSeconds = mins * 60,
            status = "completed",
            startedAt = nowIso,
            endedAt = nowIso,
            interrupted = false
        )
        val next = (listOf(rec) + _mobileSessions.value).take(60)
        _mobileSessions.value = next
        saveMobileSessions(next)
        onLocalStateChanged?.invoke()
    }

    /**
     * Reconcile today's UsageStats from vocab & reading apps (墨墨 / 不背单词 / 扇贝 / 欧路 / 微信读书 / WPS):
     * - Idempotently upserts daily mobile sessions so Desktop heatmap & timeline reflect phone study time.
     * - Automatically completes today's English vocab task & closes inner English ring once threshold is met.
     * - Fires a single one-time Aicy Ring pulse per day when auto-checkin triggers.
     */
    fun reconcileStudyAppUsage(
        appContext: Context = context,
        notifyOnAutoCheckin: Boolean = true
    ): StudyAppUsageSnapshot {
        val today = LocalDate.now()
        val todayIso = today.toString()
        val threshold = _settings.value.autoVocabCheckinMinutes
        val snap = StudyAppTracker.queryTodayUsage(appContext, threshold, today)
        _studyAppUsage.value = snap

        if (!snap.hasPermission) return snap

        var stateMutated = false
        var sessions = _mobileSessions.value
        val nowIso = Instant.now().toString()

        // 1. Upsert daily vocab session (墨墨 / 不背单词 / 扇贝 / 欧路 / AnkiDroid)
        if (snap.vocabMinutes >= 3) {
            val vocabId = "fs-mob-auto-vocab-$todayIso"
            val topVocab = snap.appBreakdown
                .firstOrNull { it.category == StudyAppCategory.VOCAB }
                ?.displayName ?: "背词联动"
            val newSec = snap.vocabSeconds.toInt().coerceAtLeast(180)
            val existing = sessions.firstOrNull { it.id == vocabId }
            val crossedThresholdNow =
                snap.vocabThresholdMet && (existing == null || existing.actualSeconds < threshold * 60)
            if (existing == null || newSec - existing.actualSeconds >= 120 || crossedThresholdNow) {
                val rec = MobileFocusSession(
                    id = vocabId,
                    taskTitle = "无感背词 · $topVocab ${snap.vocabMinutes}m",
                    planDate = todayIso,
                    subject = SubjectCode.ENGLISH1,
                    mode = "auto_link",
                    activityType = "practice",
                    plannedMinutes = threshold.coerceAtLeast(snap.vocabMinutes),
                    actualSeconds = maxOf(existing?.actualSeconds ?: 0, newSec),
                    status = "completed",
                    startedAt = existing?.startedAt?.ifBlank { nowIso } ?: nowIso,
                    endedAt = nowIso,
                    interrupted = false
                )
                sessions = (listOf(rec) + sessions.filterNot { it.id == vocabId }).take(60)
                stateMutated = true
            }
        }

        // 2. Upsert daily reading/study session (微信读书 / WPS / Obsidian / MOOC)
        if (snap.readingMinutes >= 5) {
            val readId = "fs-mob-auto-reading-$todayIso"
            val topRead = snap.appBreakdown
                .firstOrNull { it.category == StudyAppCategory.READING_STUDY }
                ?.displayName ?: "手机阅读"
            val subj = if (topRead.contains("读书") || topRead.contains("扇贝")) {
                SubjectCode.ENGLISH1
            } else {
                SubjectCode.MECH841
            }
            val newSec = snap.readingSeconds.toInt().coerceAtLeast(300)
            val existing = sessions.firstOrNull { it.id == readId }
            if (existing == null || newSec - existing.actualSeconds >= 180) {
                val rec = MobileFocusSession(
                    id = readId,
                    taskTitle = "无感阅读 · $topRead ${snap.readingMinutes}m",
                    planDate = todayIso,
                    subject = subj,
                    mode = "auto_link",
                    activityType = "practice",
                    plannedMinutes = snap.readingMinutes,
                    actualSeconds = maxOf(existing?.actualSeconds ?: 0, newSec),
                    status = "completed",
                    startedAt = existing?.startedAt?.ifBlank { nowIso } ?: nowIso,
                    endedAt = nowIso,
                    interrupted = false
                )
                sessions = (listOf(rec) + sessions.filterNot { it.id == readId }).take(60)
                stateMutated = true
            }
        }

        if (stateMutated) {
            _mobileSessions.value = sessions
            saveMobileSessions(sessions)
        }

        // 3. Auto-check today's English vocab task & close inner ring once threshold is reached!
        var autoCheckedTaskNow = false
        if (snap.vocabThresholdMet) {
            val currentTasks = _tasks.value
            val targetTask = currentTasks.firstOrNull { t ->
                !t.completed && t.subject == SubjectCode.ENGLISH1 &&
                    (t.title.contains("词") || t.title.contains("背") || t.title.contains("vocab", ignoreCase = true))
            } ?: currentTasks.firstOrNull { t ->
                !t.completed && t.subject == SubjectCode.ENGLISH1
            }

            if (targetTask != null) {
                val nextTasks = currentTasks.map { t ->
                    if (t.id == targetTask.id) t.copy(completed = true) else t
                }
                _tasks.value = nextTasks
                saveTasks(nextTasks)
                recomputeRings(nextTasks)
                autoCheckedTaskNow = true
                stateMutated = true
            }
        }

        // Ensure inner English ring reflects live vocab progress even before reaching 100%
        if (threshold > 0 && snap.vocabMinutes > 0) {
            val vocabRatio = (snap.vocabMinutes.toFloat() / threshold.toFloat()).coerceIn(0f, 1f)
            val cur = _ringProgress.value
            if (vocabRatio > cur.third + 0.01f) {
                _ringProgress.value = Triple(cur.first, cur.second, vocabRatio)
                prefs.edit().putFloat(KEY_RING_ENG, vocabRatio).apply()
                KyanFocusWidgetProvider.refreshAll(appContext)
            }
        }

        if (snap.vocabThresholdMet && notifyOnAutoCheckin) {
            val lastNotified = prefs.getString(KEY_AUTO_VOCAB_NOTIFIED_DATE, "")
            if (lastNotified != todayIso) {
                prefs.edit().putString(KEY_AUTO_VOCAB_NOTIFIED_DATE, todayIso).apply()
                val topVocab = snap.appBreakdown
                    .firstOrNull { it.category == StudyAppCategory.VOCAB }
                    ?.displayName ?: "背词 App"
                AicyNotificationHelper.fireAicyPulse(
                    context = appContext,
                    title = "英语内环已自动闭合 · $topVocab ${snap.vocabMinutes}m",
                    body = "已自动点亮今日英语单词打卡并同步回电脑端热力图",
                    isWarning = false
                )
            }
        }

        if (stateMutated || autoCheckedTaskNow) {
            KyanFocusWidgetProvider.refreshAll(appContext)
            onLocalStateChanged?.invoke()
        }

        return snap
    }

    fun exportFullLocalBackupJson(): String {
        val root = JSONObject().apply {
            put("format", "kyanfocus-backup-v2")
            put("exportedAt", Instant.now().toString())
            put("data", buildCloudPlanPayload("local-backup"))
        }
        return root.toString(2)
    }

    fun importFullLocalBackupJson(rawJson: String): Result<String> = runCatching {
        val root = JSONObject(rawJson)
        val dataObj = root.optJSONObject("data") ?: root
        // Accept either Android/cloud snake_case format OR Desktop camelCase `.kyanbackup` format!
        if (dataObj.has("syllabus_json") || dataObj.has("mistakes_snapshot")) {
            applyRemotePlanProfile(dataObj)
        } else {
            // Desktop camelCase backup bridge
            val converted = JSONObject().apply {
                dataObj.optJSONObject("activeSyllabus")?.let { put("syllabus_json", it) }
                dataObj.optJSONArray("mistakes")?.let { put("mistakes_snapshot", it) }
                dataObj.optJSONArray("contextVocabCards")?.let { put("context_vocab_snapshot", it) }
                dataObj.optJSONArray("customPassages")?.let { put("custom_passages_snapshot", it) }
                dataObj.optJSONObject("completedPassageDates")?.let { put("completed_passage_dates", it) }
                dataObj.optJSONArray("feynmanNotes")?.let { put("feynman_notes_snapshot", it) }
                dataObj.optJSONArray("mockExamLogs")?.let { put("mock_exam_logs_snapshot", it) }
                dataObj.optJSONArray("sessions")?.let { put("sessions_snapshot", it) }
                dataObj.optJSONObject("completedTaskIds")?.let { put("completed_task_ids", it) }
                dataObj.optJSONObject("actualMinutesByDate")?.let { put("actual_minutes_by_date", it) }
                put("updated_at", Instant.now().toString())
            }
            applyRemotePlanProfile(converted)
        }
        onLocalStateChanged?.invoke()
        "已完整恢复本地备份并触发双端同步"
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
        _mobileSessions.value.filter { it.planDate == todayStr }.forEach { s ->
            val mins = (s.actualSeconds / 60).coerceAtLeast(1)
            actualToday.put(s.subject.code, actualToday.optInt(s.subject.code, 0) + mins)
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
                    if (m.errorCause.isNotBlank()) put("errorCause", m.errorCause)
                    put("errorTags", JSONArray().apply { if (m.errorCause.isNotBlank()) put(m.errorCause) })
                    put("masteryLevel", m.mastery.code)
                    put("intervalStep", m.intervalStep)
                    put("intervalDays", m.intervalDays)
                    put("reviewCount", 1)
                    put("nextReviewDate", m.nextReviewDate)
                    put("archived", false)
                }
            )
        }

        val vocabArr = JSONArray()
        _contextVocabCards.value.forEach { v ->
            vocabArr.put(
                JSONObject().apply {
                    put("id", v.id)
                    put("word", v.word)
                    put("familiarMeaning", v.familiarMeaning)
                    put("examMeaning", v.examMeaning)
                    put("example", v.example)
                    put("logicTip", v.logicTip)
                    put("masteryLevel", v.mastery.code)
                    put("intervalStep", v.intervalStep)
                    put("intervalDays", v.intervalDays)
                    put("reviewCount", v.reviewCount)
                    if (v.lastReviewedDate != null) put("lastReviewedDate", v.lastReviewedDate)
                    put("nextReviewDate", v.nextReviewDate)
                }
            )
        }

        val passagesArr = JSONArray()
        _customPassages.value.forEach { p -> passagesArr.put(VocabPassagesMobile.passageToJson(p)) }

        val completedPassagesObj = JSONObject()
        _completedPassageDates.value.forEach { (k, v) -> completedPassagesObj.put(k, v) }

        val feynmanArr = JSONArray()
        _feynmanNotes.value.forEach { f ->
            feynmanArr.put(
                JSONObject().apply {
                    put("date", f.date)
                    put("bullets", JSONArray().apply { f.bullets.forEach { put(it) } })
                    put("reviewedNextDay", f.reviewedNextDay)
                }
            )
        }

        val mockArr = JSONArray()
        _mockExamLogs.value.forEach { mk ->
            mockArr.put(
                JSONObject().apply {
                    put("id", mk.id)
                    put("date", mk.date)
                    put("presetId", mk.presetId)
                    put("subject", mk.subject.code)
                    put("title", mk.title)
                    put("score", mk.score)
                    put("totalScore", mk.totalScore)
                    put("overtimeMinutes", mk.overtimeMinutes)
                    put("weakNote", mk.weakNote)
                }
            )
        }

        val sessionsArr = JSONArray()
        _mobileSessions.value.forEach { s ->
            sessionsArr.put(
                JSONObject().apply {
                    put("id", s.id)
                    put("taskId", JSONObject.NULL)
                    put("taskTitle", s.taskTitle)
                    put("planDate", s.planDate)
                    put("subject", s.subject.code)
                    put("mode", s.mode)
                    put("activityType", s.activityType)
                    put("plannedMinutes", s.plannedMinutes)
                    put("actualSeconds", s.actualSeconds)
                    put("status", s.status)
                    put("startedAt", s.startedAt)
                    put("endedAt", s.endedAt)
                    put("interrupted", s.interrupted)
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
            put("context_vocab_snapshot", vocabArr)
            put("custom_passages_snapshot", passagesArr)
            put("completed_passage_dates", completedPassagesObj)
            put("feynman_notes_snapshot", feynmanArr)
            put("mock_exam_logs_snapshot", mockArr)
            put("sessions_snapshot", sessionsArr)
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

            // Sync Ebbinghaus mistake cards from Desktop while preserving local photoUri
            val localPhotoById = _mistakes.value.associate { it.id to it.photoUri }
            val mArr = row.optJSONArray("mistakes_snapshot")
            if (mArr != null && mArr.length() > 0) {
                val syncedMistakes = (0 until mArr.length()).mapNotNull { i ->
                    val o = mArr.optJSONObject(i) ?: return@mapNotNull null
                    val id = o.optString("id", "mc-sync-$i")
                    MistakeCard(
                        id = id,
                        subject = SubjectCode.fromCode(o.optString("subject")),
                        bookRef = o.optString("bookRef", "错题卡"),
                        pageNo = o.optString("pageNo", ""),
                        questionNo = o.optString("questionNo", ""),
                        coreInsight = o.optString("coreInsight", ""),
                        errorCause = o.optString("errorCause", ""),
                        photoUri = localPhotoById[id],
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

            // Sync Context Vocab Cards (English-1 tricky words + user article words)
            val vArr = row.optJSONArray("context_vocab_snapshot")
            if (vArr != null && vArr.length() > 0) {
                val syncedVocab = (0 until vArr.length()).mapNotNull { i ->
                    val o = vArr.optJSONObject(i) ?: return@mapNotNull null
                    val word = o.optString("word", "").trim()
                    if (word.isEmpty()) return@mapNotNull null
                    ContextVocabRecord(
                        id = o.optString("id", "ev-sync-$i"),
                        word = word,
                        familiarMeaning = o.optString("familiarMeaning", ""),
                        examMeaning = o.optString("examMeaning", ""),
                        example = o.optString("example", ""),
                        logicTip = o.optString("logicTip", ""),
                        mastery = MasteryLevel.entries.firstOrNull { it.code == o.optString("masteryLevel") }
                            ?: MasteryLevel.FUZZY,
                        intervalStep = o.optInt("intervalStep", 0),
                        intervalDays = o.optInt("intervalDays", 1),
                        reviewCount = o.optInt("reviewCount", 0),
                        lastReviewedDate = o.optString("lastReviewedDate", "").takeIf { it.isNotBlank() && it != "null" },
                        nextReviewDate = o.optString("nextReviewDate", LocalDate.now().toString())
                    )
                }
                if (syncedVocab.isNotEmpty()) {
                    _contextVocabCards.value = syncedVocab
                    saveContextVocab(syncedVocab)
                }
            }

            // Sync Custom AI/User Article-Vocab Passages
            val pArr = row.optJSONArray("custom_passages_snapshot")
            if (pArr != null && pArr.length() > 0) {
                val syncedPassages = (0 until pArr.length()).mapNotNull { i ->
                    pArr.optJSONObject(i)?.let { VocabPassagesMobile.passageFromJson(it) }
                }
                if (syncedPassages.isNotEmpty()) {
                    _customPassages.value = syncedPassages
                    saveCustomPassages(syncedPassages)
                }
            }

            val cpObj = row.optJSONObject("completed_passage_dates")
            if (cpObj != null) {
                val merged = _completedPassageDates.value.toMutableMap()
                cpObj.keys().forEach { k -> merged[k] = cpObj.optString(k, LocalDate.now().toString()) }
                _completedPassageDates.value = merged
                saveCompletedPassages(merged)
            }

            val fArr = row.optJSONArray("feynman_notes_snapshot")
            if (fArr != null && fArr.length() > 0) {
                val syncedF = (0 until fArr.length()).mapNotNull { i ->
                    val o = fArr.optJSONObject(i) ?: return@mapNotNull null
                    val bArr = o.optJSONArray("bullets")
                    val bullets = if (bArr != null) (0 until bArr.length()).map { bArr.optString(it) } else emptyList()
                    FeynmanNoteMobile(
                        date = o.optString("date", LocalDate.now().toString()),
                        bullets = bullets,
                        reviewedNextDay = o.optBoolean("reviewedNextDay", false)
                    )
                }
                if (syncedF.isNotEmpty()) {
                    _feynmanNotes.value = syncedF
                    saveFeynmanNotes(syncedF)
                }
            }

            val mkArr = row.optJSONArray("mock_exam_logs_snapshot")
            if (mkArr != null && mkArr.length() > 0) {
                val syncedMk = (0 until mkArr.length()).mapNotNull { i ->
                    val o = mkArr.optJSONObject(i) ?: return@mapNotNull null
                    MockExamRecordMobile(
                        id = o.optString("id", "mk-sync-$i"),
                        date = o.optString("date", LocalDate.now().toString()),
                        presetId = o.optString("presetId", ""),
                        subject = SubjectCode.fromCode(o.optString("subject")),
                        title = o.optString("title", "模考"),
                        score = o.optInt("score", 0),
                        totalScore = o.optInt("totalScore", 150),
                        overtimeMinutes = o.optInt("overtimeMinutes", 0),
                        weakNote = o.optString("weakNote", "")
                    )
                }
                if (syncedMk.isNotEmpty()) {
                    _mockExamLogs.value = syncedMk
                    saveMockExamLogs(syncedMk)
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
        entertainmentQuizGate = prefs.getBoolean(KEY_QUIZ_GATE, true),
        autoVocabCheckinMinutes = prefs.getInt(KEY_AUTO_VOCAB_MINS, 15)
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
                    errorCause = o.optString("errorCause", ""),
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
                    put("errorCause", c.errorCause)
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

    private fun loadContextVocab(): List<ContextVocabRecord> {
        val raw = prefs.getString(KEY_CONTEXT_VOCAB_JSON, null)
            ?: return VocabPassagesMobile.seedDefaultContextVocab()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { i ->
                val o = arr.optJSONObject(i) ?: return@mapNotNull null
                ContextVocabRecord(
                    id = o.optString("id", "ev-$i"),
                    word = o.optString("word", ""),
                    familiarMeaning = o.optString("familiarMeaning", ""),
                    examMeaning = o.optString("examMeaning", ""),
                    example = o.optString("example", ""),
                    logicTip = o.optString("logicTip", ""),
                    mastery = MasteryLevel.entries.firstOrNull { it.code == o.optString("mastery") }
                        ?: MasteryLevel.FUZZY,
                    intervalStep = o.optInt("intervalStep", 0),
                    intervalDays = o.optInt("intervalDays", 1),
                    reviewCount = o.optInt("reviewCount", 0),
                    lastReviewedDate = o.optString("lastReviewedDate", "").ifBlank { null },
                    nextReviewDate = o.optString("nextReviewDate", LocalDate.now().toString())
                )
            }.ifEmpty { VocabPassagesMobile.seedDefaultContextVocab() }
        }.getOrElse { VocabPassagesMobile.seedDefaultContextVocab() }
    }

    private fun saveContextVocab(items: List<ContextVocabRecord>) {
        val arr = JSONArray()
        items.forEach { v ->
            arr.put(
                JSONObject().apply {
                    put("id", v.id)
                    put("word", v.word)
                    put("familiarMeaning", v.familiarMeaning)
                    put("examMeaning", v.examMeaning)
                    put("example", v.example)
                    put("logicTip", v.logicTip)
                    put("mastery", v.mastery.code)
                    put("intervalStep", v.intervalStep)
                    put("intervalDays", v.intervalDays)
                    put("reviewCount", v.reviewCount)
                    put("lastReviewedDate", v.lastReviewedDate ?: "")
                    put("nextReviewDate", v.nextReviewDate)
                }
            )
        }
        prefs.edit().putString(KEY_CONTEXT_VOCAB_JSON, arr.toString()).apply()
    }

    private fun loadCustomPassages(): List<MobileVocabPassage> {
        val raw = prefs.getString(KEY_CUSTOM_PASSAGES_JSON, null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { i ->
                arr.optJSONObject(i)?.let { VocabPassagesMobile.passageFromJson(it) }
            }
        }.getOrElse { emptyList() }
    }

    private fun saveCustomPassages(items: List<MobileVocabPassage>) {
        val arr = JSONArray()
        items.forEach { arr.put(VocabPassagesMobile.passageToJson(it)) }
        prefs.edit().putString(KEY_CUSTOM_PASSAGES_JSON, arr.toString()).apply()
    }

    private fun loadCompletedPassages(): Map<String, String> {
        val raw = prefs.getString(KEY_COMPLETED_PASSAGES_JSON, null) ?: return emptyMap()
        return runCatching {
            val obj = JSONObject(raw)
            buildMap { obj.keys().forEach { k -> put(k, obj.optString(k)) } }
        }.getOrElse { emptyMap() }
    }

    private fun saveCompletedPassages(map: Map<String, String>) {
        val obj = JSONObject()
        map.forEach { (k, v) -> obj.put(k, v) }
        prefs.edit().putString(KEY_COMPLETED_PASSAGES_JSON, obj.toString()).apply()
    }

    private fun loadFeynmanNotes(): List<FeynmanNoteMobile> {
        val raw = prefs.getString(KEY_FEYNMAN_JSON, null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { i ->
                val o = arr.optJSONObject(i) ?: return@mapNotNull null
                val bArr = o.optJSONArray("bullets")
                val bullets = if (bArr != null) (0 until bArr.length()).map { bArr.optString(it) } else emptyList()
                FeynmanNoteMobile(o.optString("date"), bullets, o.optBoolean("reviewedNextDay", false))
            }
        }.getOrElse { emptyList() }
    }

    private fun saveFeynmanNotes(items: List<FeynmanNoteMobile>) {
        val arr = JSONArray()
        items.forEach { f ->
            arr.put(
                JSONObject().apply {
                    put("date", f.date)
                    put("bullets", JSONArray().apply { f.bullets.forEach { put(it) } })
                    put("reviewedNextDay", f.reviewedNextDay)
                }
            )
        }
        prefs.edit().putString(KEY_FEYNMAN_JSON, arr.toString()).apply()
    }

    private fun loadMockExamLogs(): List<MockExamRecordMobile> {
        val raw = prefs.getString(KEY_MOCK_LOGS_JSON, null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { i ->
                val o = arr.optJSONObject(i) ?: return@mapNotNull null
                MockExamRecordMobile(
                    id = o.optString("id", "mk-$i"),
                    date = o.optString("date", ""),
                    presetId = o.optString("presetId", ""),
                    subject = SubjectCode.fromCode(o.optString("subject")),
                    title = o.optString("title", "模考"),
                    score = o.optInt("score", 0),
                    totalScore = o.optInt("totalScore", 150),
                    overtimeMinutes = o.optInt("overtimeMinutes", 0),
                    weakNote = o.optString("weakNote", "")
                )
            }
        }.getOrElse { emptyList() }
    }

    private fun saveMockExamLogs(items: List<MockExamRecordMobile>) {
        val arr = JSONArray()
        items.forEach { mk ->
            arr.put(
                JSONObject().apply {
                    put("id", mk.id)
                    put("date", mk.date)
                    put("presetId", mk.presetId)
                    put("subject", mk.subject.code)
                    put("title", mk.title)
                    put("score", mk.score)
                    put("totalScore", mk.totalScore)
                    put("overtimeMinutes", mk.overtimeMinutes)
                    put("weakNote", mk.weakNote)
                }
            )
        }
        prefs.edit().putString(KEY_MOCK_LOGS_JSON, arr.toString()).apply()
    }

    private fun loadMobileSessions(): List<MobileFocusSession> {
        val raw = prefs.getString(KEY_MOBILE_SESSIONS_JSON, null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { i ->
                val o = arr.optJSONObject(i) ?: return@mapNotNull null
                MobileFocusSession(
                    id = o.optString("id", "fs-mob-$i"),
                    taskTitle = o.optString("taskTitle", "手机专注"),
                    planDate = o.optString("planDate", LocalDate.now().toString()),
                    subject = SubjectCode.fromCode(o.optString("subject")),
                    mode = o.optString("mode", "standard"),
                    activityType = o.optString("activityType", "practice"),
                    plannedMinutes = o.optInt("plannedMinutes", 30),
                    actualSeconds = o.optInt("actualSeconds", 1800),
                    status = o.optString("status", "completed"),
                    startedAt = o.optString("startedAt", ""),
                    endedAt = o.optString("endedAt", ""),
                    interrupted = o.optBoolean("interrupted", false)
                )
            }
        }.getOrElse { emptyList() }
    }

    private fun saveMobileSessions(items: List<MobileFocusSession>) {
        val arr = JSONArray()
        items.forEach { s ->
            arr.put(
                JSONObject().apply {
                    put("id", s.id)
                    put("taskTitle", s.taskTitle)
                    put("planDate", s.planDate)
                    put("subject", s.subject.code)
                    put("mode", s.mode)
                    put("activityType", s.activityType)
                    put("plannedMinutes", s.plannedMinutes)
                    put("actualSeconds", s.actualSeconds)
                    put("status", s.status)
                    put("startedAt", s.startedAt)
                    put("endedAt", s.endedAt)
                    put("interrupted", s.interrupted)
                }
            )
        }
        prefs.edit().putString(KEY_MOBILE_SESSIONS_JSON, arr.toString()).apply()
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
        private const val KEY_AUTO_VOCAB_MINS = "auto_vocab_checkin_mins"
        private const val KEY_AUTO_VOCAB_NOTIFIED_DATE = "auto_vocab_notified_date"
        private const val KEY_CONTEXT_VOCAB_JSON = "context_vocab_json"
        private const val KEY_CUSTOM_PASSAGES_JSON = "custom_passages_json"
        private const val KEY_COMPLETED_PASSAGES_JSON = "completed_passages_json"
        private const val KEY_FEYNMAN_JSON = "feynman_notes_json"
        private const val KEY_MOCK_LOGS_JSON = "mock_exam_logs_json"
        private const val KEY_MOBILE_SESSIONS_JSON = "mobile_sessions_json"
    }
}
