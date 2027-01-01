package com.kyanfocus.domain

import org.json.JSONArray
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.Base64

data class BuiltinMobileTemplate(
    val id: String,
    val name: String,
    val badge: String,
    val description: String,
    val profile: ActivePlanProfile,
    val starterTasks: List<MobileTask>
)

sealed class PlanImportResult {
    data class Success(val profile: ActivePlanProfile, val tasks: List<MobileTask>) : PlanImportResult()
    data class Error(val message: String) : PlanImportResult()
}

data class DecodedPairingConfig(
    val githubRepo: String = "",
    val githubToken: String = "",
    val githubBranch: String = "main",
    val supabaseUrl: String = "",
    val supabaseAnonKey: String = "",
    val userId: String = "",
    val webAiUrl: String = "",
    val subscribedPlanUrl: String = ""
)

data class OfficialStaticPlanLink(
    val id: String,
    val label: String,
    val url: String
)

/**
 * Universal multi-major plan importer (JSON / Markdown / CSV) + KYANPAIR1 cross-device pairing codec.
 * 100% compatible with Desktop `@kyanfocus/scheduler-core` exports & Supabase `user_plan_profiles`.
 */
object PlanImporter {

    private val isoDateRegex = Regex("""^\d{4}-\d{2}-\d{2}$""")

    val OFFICIAL_STATIC_PLANS: List<OfficialStaticPlanLink> = listOf(
        OfficialStaticPlanLink(
            id = "xidian-841-2028",
            label = "西电机电 841",
            url = "https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/xidian-841-2028.json"
        ),
        OfficialStaticPlanLink(
            id = "cs-408-2028",
            label = "计算机 408",
            url = "https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/cs-408-2028.json"
        ),
        OfficialStaticPlanLink(
            id = "ee-signal-2028",
            label = "信号与系统",
            url = "https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/ee-signal-2028.json"
        ),
        OfficialStaticPlanLink(
            id = "eng-master-math2-2028",
            label = "工科专硕",
            url = "https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/eng-master-math2-2028.json"
        )
    )

    val BUILTIN_TEMPLATES: List<BuiltinMobileTemplate> = listOf(
        BuiltinMobileTemplate(
            id = "xidian-841-2028",
            name = "西电机电 2028 · 841 机械原理",
            badge = "默认",
            description = "数学一 + 841 机械原理（孙桓）+ 英语一 + 政治",
            profile = ActivePlanProfile(
                planId = "xidian-841-2028",
                planName = "西电机电 2028 · 841 机械原理",
                targetUniversity = "西安电子科技大学",
                targetSchool = "机电工程学院",
                startDate = "2026-12-24",
                examDate = "2027-12-20",
                math1Name = "数学一",
                mech841Name = "841 机械原理",
                english1Name = "英语一",
                politicsName = "思想政治理论"
            ),
            starterTasks = listOf(
                MobileTask("mob-xd-1", SubjectCode.MATH1, "第1讲 函数极限与连续 · 听课精讲 + 1000题 A组", "张宇基础30讲", "08:30", 150),
                MobileTask("mob-xd-2", SubjectCode.MECH841, "第2章 机构结构分析与自由度 · 虚约束核对", "孙桓《机械原理》第9版", "14:30", 50),
                MobileTask("mob-xd-3", SubjectCode.ENGLISH1, "核心词循环 60 词 + 拆解长难句 2 句", "红宝书 / 墨墨", "19:00", 60)
            )
        ),
        BuiltinMobileTemplate(
            id = "cs-408-2028",
            name = "计算机 408 通用考研",
            badge = "热门",
            description = "数学一 + 408 计算机综合（王道四科）+ 英语一 + 政治",
            profile = ActivePlanProfile(
                planId = "cs-408-2028",
                planName = "计算机 408 通用考研",
                targetUniversity = "目标院校（可自定义）",
                targetSchool = "计算机学院 · 408",
                startDate = "2026-12-24",
                examDate = "2027-12-20",
                math1Name = "数学一",
                mech841Name = "408 计算机综合",
                english1Name = "英语一",
                politicsName = "思想政治理论"
            ),
            starterTasks = listOf(
                MobileTask("mob-408-1", SubjectCode.MATH1, "高数上册：极限/导数/积分精讲 + 习题过关", "数学一基础讲义", "08:30", 150),
                MobileTask("mob-408-2", SubjectCode.MECH841, "数据结构：线性表/树/图 + 王道算法题入门", "王道 408 四件套", "14:30", 90),
                MobileTask("mob-408-3", SubjectCode.ENGLISH1, "每日核心词 60 词 + 真题阅读精读 1 篇", "核心词汇 + 真题", "19:00", 60)
            )
        ),
        BuiltinMobileTemplate(
            id = "ee-signal-2028",
            name = "电子信息 / 通信（信号与系统）",
            badge = "工科",
            description = "数学一 + 信号与系统/电路分析 + 英语一 + 政治",
            profile = ActivePlanProfile(
                planId = "ee-signal-2028",
                planName = "电子信息 / 通信（信号与系统）",
                targetUniversity = "目标院校（可自定义）",
                targetSchool = "电子信息与通信学院",
                startDate = "2026-12-24",
                examDate = "2027-12-20",
                math1Name = "数学一",
                mech841Name = "信号与系统",
                english1Name = "英语一",
                politicsName = "思想政治理论"
            ),
            starterTasks = listOf(
                MobileTask("mob-ee-1", SubjectCode.MATH1, "高数/线代基础精讲 + 2倍配套习题", "数学一基础讲义", "08:30", 150),
                MobileTask("mob-ee-2", SubjectCode.MECH841, "时域卷积与傅里叶变换性质推导 + 课后题", "《信号与系统》教材", "14:30", 75),
                MobileTask("mob-ee-3", SubjectCode.ENGLISH1, "核心词循环 60 词 + 长难句拆解", "核心词汇 + 真题", "19:00", 60)
            )
        ),
        BuiltinMobileTemplate(
            id = "eng-master-math2-2028",
            name = "工科专硕通用（数二 + 英二）",
            badge = "专硕",
            description = "数学二 + 自命题专业课 + 英语二 + 政治",
            profile = ActivePlanProfile(
                planId = "eng-master-math2-2028",
                planName = "工科专硕通用（数二 + 英二）",
                targetUniversity = "目标院校（可自定义）",
                targetSchool = "工科专硕方向",
                startDate = "2026-12-24",
                examDate = "2027-12-20",
                math1Name = "数学二",
                mech841Name = "自命题专业课",
                english1Name = "英语二",
                politicsName = "思想政治理论"
            ),
            starterTasks = listOf(
                MobileTask("mob-m2-1", SubjectCode.MATH1, "数二高数核心计算 + 线代基础过关", "数学二基础讲义", "08:30", 150),
                MobileTask("mob-m2-2", SubjectCode.MECH841, "目标院校指定教材核心章节精读与例题", "自命题专业课教材", "14:30", 75),
                MobileTask("mob-m2-3", SubjectCode.ENGLISH1, "核心词循环 60 词 + 英语二阅读精刷", "英语二真题", "19:00", 60)
            )
        )
    )

    private fun buildDefaultPhasesJson(startDateStr: String, examDateStr: String): JSONArray {
        val start = runCatching { LocalDate.parse(startDateStr) }.getOrElse { LocalDate.of(2026, 12, 24) }
        val exam = runCatching { LocalDate.parse(examDateStr) }.getOrElse { LocalDate.of(2027, 12, 20) }
        val totalDays = ChronoUnit.DAYS.between(start, exam).toInt().coerceAtLeast(14)
        val lastStudy = exam.minusDays(1)

        val dFound = (totalDays * 0.52).toInt().coerceAtLeast(4)
        val dInt = (totalDays * 0.26).toInt().coerceAtLeast(4)
        val dPast = (totalDays * 0.16).toInt().coerceAtLeast(3)

        val fEnd = start.plusDays((dFound - 1).toLong())
        val iStart = fEnd.plusDays(1)
        val iEnd = iStart.plusDays((dInt - 1).toLong())
        val pStart = iEnd.plusDays(1)
        val pEnd = pStart.plusDays((dPast - 1).toLong())
        val sStart = pEnd.plusDays(1)
        val politicsStart = iStart.plusDays((dInt * 0.6).toLong())

        fun phaseObj(
            code: String,
            name: String,
            s: LocalDate,
            e: LocalDate,
            ratio: Double,
            tM: Int, tP: Int, tE: Int, tPol: Int,
            dM: Int, dP: Int, dE: Int, dPol: Int,
            polStart: LocalDate? = null
        ): JSONObject = JSONObject().apply {
            put("code", code)
            put("name", name)
            put("startDate", s.toString())
            put("endDate", e.toString())
            put("mathRatioMin", ratio)
            if (polStart != null) put("politicsStartDate", polStart.toString())
            put("dailyTargetMinutes", JSONObject().apply {
                put("math1", tM); put("mech841", tP); put("english1", tE); put("politics", tPol)
            })
            put("dailyFlexibleMinutes", 30)
            put("deLoadBaseline", JSONObject().apply {
                put("math1", dM); put("mech841", dP); put("english1", dE); put("politics", dPol)
            })
        }

        return JSONArray().apply {
            put(phaseObj("foundation", "基础期", start, fEnd, 0.4, 150, 60, 60, 0, 40, 20, 30, 0))
            put(phaseObj("intensive", "强化期", iStart, iEnd, 0.4, 240, 120, 75, 45, 80, 45, 35, 20, politicsStart))
            put(phaseObj("past_papers", "真题期", pStart, pEnd, 0.35, 210, 150, 90, 90, 80, 60, 40, 30))
            put(phaseObj("sprint", "冲刺期", sStart, lastStudy, 0.3, 180, 150, 90, 120, 90, 60, 45, 60))
        }
    }

    private fun buildDefaultMilestonesJson(examDateStr: String, targetLabel: String): JSONArray {
        val year = examDateStr.take(4).ifBlank { "2027" }
        val examYear = (year.toIntOrNull() ?: 2027) + 1
        fun ms(id: String, date: String, title: String, cat: String) = JSONObject().apply {
            put("id", id); put("date", date); put("title", title); put("category", cat)
        }
        return JSONArray().apply {
            put(ms("ms-syllabus", "$year-09-15", "$examYear 考试大纲发布核对", "exam_admin"))
            put(ms("ms-pre-reg", "$year-09-24", "研招网预报名开启", "exam_admin"))
            put(ms("ms-formal-reg", "$year-10-08", "研招网正式报名开启", "exam_admin"))
            put(ms("ms-confirm", "$year-11-01", "报考点网上确认", "exam_admin"))
            put(ms("ms-admit-card", "$year-12-10", "准考证下载打印", "exam_admin"))
            put(ms("ms-exam-day", examDateStr, "$targetLabel 初试日", "exam_day"))
        }
    }

    fun buildPortableSyllabusJson(profile: ActivePlanProfile, tasks: List<MobileTask>): String {
        val trimmed = profile.syllabusJson.trim()
        if (trimmed.startsWith("{")) {
            val existingValid = runCatching {
                val obj = JSONObject(trimmed)
                val phases = obj.optJSONArray("phases")
                val milestones = obj.optJSONArray("milestones")
                phases != null && phases.length() > 0 && milestones != null && milestones.length() > 0
            }.getOrDefault(false)
            if (existingValid) return trimmed
        }
        val totalDays = runCatching {
            ChronoUnit.DAYS.between(LocalDate.parse(profile.startDate), LocalDate.parse(profile.examDate)).toInt()
        }.getOrDefault(361).coerceAtLeast(14)
        val subjects = JSONObject().apply {
            put("math1", JSONObject().put("name", profile.math1Name).put("ringSlot", "outer"))
            put("mech841", JSONObject().put("name", profile.mech841Name).put("ringSlot", "middle"))
            put("english1", JSONObject().put("name", profile.english1Name).put("ringSlot", "inner"))
            put("politics", JSONObject().put("name", profile.politicsName).put("ringSlot", "auxiliary"))
        }
        val units = JSONArray()
        tasks.forEachIndexed { i, t ->
            units.put(
                JSONObject().apply {
                    put("key", t.id.ifBlank { "mob-u-${i + 1}" })
                    put("phase", "foundation")
                    put("subject", t.subject.code)
                    put("tier", "core")
                    put("book", t.sourceRef.ifBlank { profile.subjectName(t.subject) })
                    put("chapter", t.title.substringBefore("·").trim().ifBlank { t.title })
                    put("title", t.title)
                    put("sessions", 30)
                    put("estimatedMinutes", t.estimatedMinutes)
                    put("recommendedSlot", t.slot)
                }
            )
        }
        val root = JSONObject().apply {
            put("schemaVersion", "1.1.0")
            put("planId", profile.planId)
            put("planName", profile.planName)
            put("profile", JSONObject().apply {
                put("targetUniversity", profile.targetUniversity)
                put("targetSchool", profile.targetSchool)
                put("startDate", profile.startDate)
                put("examDate", profile.examDate)
                put("totalStudyDays", totalDays)
                put("subjects", subjects)
            })
            put("milestones", buildDefaultMilestonesJson(profile.examDate, "${profile.targetUniversity} ${profile.targetSchool}"))
            put("phases", buildDefaultPhasesJson(profile.startDate, profile.examDate))
            put("units", units)
        }
        return root.toString(2)
    }

    fun parseImportedPlan(rawInput: String): PlanImportResult {
        val text = rawInput.removePrefix("\uFEFF").trim()
        if (text.isBlank()) return PlanImportResult.Error("请输入或选择计划文件（支持 JSON / Markdown / CSV）")

        // 1. JSON (raw or inside ```json``` block from web AI)
        val fenceMatch = Regex("""```(?:json)?\s*([\s\S]*?)```""", RegexOption.IGNORE_CASE).find(text)
        val jsonCandidate = fenceMatch?.groupValues?.get(1)?.trim() ?: text
        if (jsonCandidate.startsWith("{")) {
            return parseJsonSyllabus(jsonCandidate)
        }

        // 2. CSV
        val lines = text.lines().map { it.trim() }.filter { it.isNotBlank() }
        if (lines.size >= 2 && lines.first().contains(",") &&
            Regex("subject|科目", RegexOption.IGNORE_CASE).containsMatchIn(lines.first())
        ) {
            return parseCsvPlan(lines)
        }

        // 3. Markdown outline
        return parseMarkdownPlan(lines)
    }

    fun parseJsonSyllabus(jsonText: String): PlanImportResult {
        return runCatching {
            val root = JSONObject(jsonText)
            val pObj = root.optJSONObject("profile") ?: root
            val startDate = pObj.optString("startDate", "2026-12-24").trim()
            val examDate = pObj.optString("examDate", "2027-12-20").trim()
            if (!isoDateRegex.matches(startDate) || !isoDateRegex.matches(examDate)) {
                return PlanImportResult.Error("startDate 与 examDate 必须为 YYYY-MM-DD 格式")
            }

            val uni = pObj.optString("targetUniversity", pObj.optString("university", "自定义目标院校"))
            val school = pObj.optString("targetSchool", pObj.optString("school", "自定义专业"))
            val planName = root.optString("planName", "$uni · $school")
            val planId = root.optString("planId", "custom-${System.currentTimeMillis()}")

            val subjObj = pObj.optJSONObject("subjects")
            fun readSubj(slot: String, fallback: String): String {
                val entry = subjObj?.opt(slot) ?: return fallback
                return when (entry) {
                    is JSONObject -> entry.optString("name", fallback).ifBlank { fallback }
                    is String -> entry.ifBlank { fallback }
                    else -> fallback
                }
            }

            val profile = ActivePlanProfile(
                planId = planId,
                planName = planName,
                targetUniversity = uni,
                targetSchool = school,
                startDate = startDate,
                examDate = examDate,
                math1Name = readSubj("math1", "数学一"),
                mech841Name = readSubj("mech841", "专业课"),
                english1Name = readSubj("english1", "英语一"),
                politicsName = readSubj("politics", "思想政治理论"),
                syllabusJson = jsonText,
                updatedAt = Instant.now().toString()
            )

            val tasks = extractTasksFromSyllabusJson(root, profile)
            PlanImportResult.Success(profile, tasks)
        }.getOrElse { err ->
            PlanImportResult.Error("JSON 解析失败：${err.message}")
        }
    }

    fun extractTasksFromSyllabusJson(root: JSONObject, profile: ActivePlanProfile): List<MobileTask> {
        val unitsArr = root.optJSONArray("units") ?: JSONArray()
        val pickedBySubject = linkedMapOf<SubjectCode, MobileTask>()
        for (i in 0 until unitsArr.length()) {
            val u = unitsArr.optJSONObject(i) ?: continue
            val tier = u.optString("tier", "core")
            if (tier != "core") continue
            val subj = mapSubject(u.optString("subject", "math1"), profile)
            if (pickedBySubject.containsKey(subj)) continue
            val chapter = u.optString("chapter", "")
            val title = u.optString("title", chapter)
            val fullTitle = if (chapter.isNotBlank() && !title.startsWith(chapter)) "$chapter · $title" else title
            pickedBySubject[subj] = MobileTask(
                id = "imp-${profile.planId}-${subj.code}",
                subject = subj,
                title = fullTitle.ifBlank { "${profile.subjectName(subj)} 核心学习任务" },
                sourceRef = u.optString("book", profile.subjectName(subj)),
                slot = u.optString("recommendedSlot", defaultSlot(subj)).substringBefore("-"),
                estimatedMinutes = u.optInt("estimatedMinutes", 60).coerceAtLeast(15)
            )
        }

        if (pickedBySubject.isEmpty()) {
            return listOf(
                MobileTask("imp-${profile.planId}-m1", SubjectCode.MATH1, "${profile.math1Name} 核心章节精讲与刷题", profile.math1Name, "08:30", 150),
                MobileTask("imp-${profile.planId}-m2", SubjectCode.MECH841, "${profile.mech841Name} 教材精读与习题", profile.mech841Name, "14:30", 90),
                MobileTask("imp-${profile.planId}-e1", SubjectCode.ENGLISH1, "${profile.english1Name} 核心词与真题精读", profile.english1Name, "19:00", 60)
            )
        }
        return pickedBySubject.values.toList()
    }

    private fun parseCsvPlan(lines: List<String>): PlanImportResult {
        val cols = lines.first().split(",").map { it.trim().lowercase() }
        val iSubj = cols.indexOfFirst { it.contains("subject") || it.contains("科目") }
        val iChap = cols.indexOfFirst { it.contains("chapter") || it.contains("章节") }
        val iTitle = cols.indexOfFirst { it.contains("title") || it.contains("任务") }
        val iBook = cols.indexOfFirst { it.contains("book") || it.contains("教材") }
        val iMin = cols.indexOfFirst { it.contains("min") || it.contains("分钟") }

        val profile = ActivePlanProfile(
            planId = "csv-${System.currentTimeMillis()}",
            planName = "CSV 导入备考计划",
            targetUniversity = "自定义目标",
            targetSchool = "CSV 导入计划",
            updatedAt = Instant.now().toString()
        )

        val tasks = mutableListOf<MobileTask>()
        for (i in 1 until lines.size) {
            val parts = lines[i].split(",").map { it.trim().trim('"') }
            if (parts.size < 2) continue
            val subj = mapSubject(parts.getOrNull(iSubj).orEmpty(), profile)
            val chap = parts.getOrNull(iChap).orEmpty()
            val title = parts.getOrNull(iTitle).orEmpty().ifBlank { chap }
            if (title.isBlank()) continue
            tasks.add(
                MobileTask(
                    id = "csv-t-$i",
                    subject = subj,
                    title = if (chap.isNotBlank() && chap != title) "$chap · $title" else title,
                    sourceRef = parts.getOrNull(iBook).orEmpty().ifBlank { profile.subjectName(subj) },
                    slot = defaultSlot(subj),
                    estimatedMinutes = parts.getOrNull(iMin)?.toIntOrNull()?.coerceAtLeast(15) ?: 60
                )
            )
        }
        if (tasks.isEmpty()) return PlanImportResult.Error("CSV 中未找到有效任务行")
        val finalProfile = profile.copy(syllabusJson = buildPortableSyllabusJson(profile, tasks))
        return PlanImportResult.Success(finalProfile, tasks.take(6))
    }

    private fun parseMarkdownPlan(lines: List<String>): PlanImportResult {
        var uni = "自定义目标院校"
        var school = "自定义专业"
        var startDate = "2026-12-24"
        var examDate = "2027-12-20"
        var m1 = "数学一"
        var m2 = "专业课"
        var e1 = "英语一"
        var p1 = "思想政治理论"

        val parsedItems = mutableListOf<Triple<String, String, Int>>()
        val itemBooks = mutableListOf<String>()

        for (line in lines) {
            if (line.startsWith("# ") && !line.startsWith("##")) {
                Regex("""(?:目标|院校)[：:]\s*([^|｜\n]+)""").find(line)?.groupValues?.get(1)?.trim()?.let {
                    val parts = it.split(Regex("""\s+"""))
                    uni = parts.firstOrNull().orEmpty().ifBlank { uni }
                    school = parts.drop(1).joinToString(" ").ifBlank { school }
                }
                Regex("""(?:起始日期|startDate)[：:]\s*(\d{4}-\d{2}-\d{2})""").find(line)?.groupValues?.get(1)?.let { startDate = it }
                Regex("""(?:考试日期|初试日期|examDate)[：:]\s*(\d{4}-\d{2}-\d{2})""").find(line)?.groupValues?.get(1)?.let { examDate = it }
                continue
            }
            Regex("""^[-*]\s*科目\s*([1-4])(?:\([^)]*\))?[：:]\s*(.+)$""").find(line)?.let { m ->
                val clean = m.groupValues[2].replace(Regex("""[（(][^）)]*[）)]"""), "").trim()
                when (m.groupValues[1]) {
                    "1" -> if (clean.isNotBlank()) m1 = clean
                    "2" -> if (clean.isNotBlank()) m2 = clean
                    "3" -> if (clean.isNotBlank()) e1 = clean
                    "4" -> if (clean.isNotBlank()) p1 = clean
                }
                return@let
            }
            Regex("""^[-*•]\s*[\[【]([^\]】]+)[\]】]\s*(.+)$""").find(line)?.let { m ->
                val tag = m.groupValues[1].trim()
                val segs = m.groupValues[2].split(Regex("""[|｜]""")).map { it.trim() }.filter { it.isNotBlank() }
                val title = segs.firstOrNull().orEmpty()
                val mins = segs.firstNotNullOfOrNull { Regex("""(\d+)\s*(?:分钟|分|m|min)""", RegexOption.IGNORE_CASE).find(it)?.groupValues?.get(1)?.toIntOrNull() } ?: 60
                val book = segs.drop(1).firstOrNull { !Regex("""\d+\s*(?:次|天|步|分钟|分|m)""").containsMatchIn(it) }.orEmpty()
                if (title.isNotBlank()) {
                    parsedItems.add(Triple(tag, title, mins))
                    itemBooks.add(book)
                }
            }
        }

        if (parsedItems.isEmpty()) {
            return PlanImportResult.Error("未能识别计划格式，请粘贴 JSON / Markdown 大纲（- [科目] 章节：任务 | 60分钟）或 CSV")
        }

        val profile = ActivePlanProfile(
            planId = "md-${System.currentTimeMillis()}",
            planName = "$uni · $school",
            targetUniversity = uni,
            targetSchool = school,
            startDate = startDate,
            examDate = examDate,
            math1Name = m1,
            mech841Name = m2,
            english1Name = e1,
            politicsName = p1,
            updatedAt = Instant.now().toString()
        )
        val tasks = parsedItems.mapIndexed { idx, (tag, title, mins) ->
            val subj = mapSubject(tag, profile)
            MobileTask(
                id = "md-t-${idx + 1}",
                subject = subj,
                title = title,
                sourceRef = itemBooks.getOrNull(idx).orEmpty().ifBlank { profile.subjectName(subj) },
                slot = defaultSlot(subj),
                estimatedMinutes = mins.coerceAtLeast(15)
            )
        }
        val finalProfile = profile.copy(syllabusJson = buildPortableSyllabusJson(profile, tasks))
        return PlanImportResult.Success(finalProfile, tasks.take(6))
    }

    private fun mapSubject(raw: String, profile: ActivePlanProfile): SubjectCode {
        val s = raw.trim().lowercase()
        return when {
            s == "math1" || s.contains("数学") || s.contains("数一") || s.contains("数二") || s.contains("高数") -> SubjectCode.MATH1
            s == "english1" || s.contains("英语") || s.contains("英一") || s.contains("英二") || s.contains("外语") -> SubjectCode.ENGLISH1
            s == "politics" || s.contains("政治") || s.contains("思政") -> SubjectCode.POLITICS
            profile.math1Name.isNotBlank() && s.contains(profile.math1Name.lowercase()) -> SubjectCode.MATH1
            profile.english1Name.isNotBlank() && s.contains(profile.english1Name.lowercase()) -> SubjectCode.ENGLISH1
            profile.politicsName.isNotBlank() && s.contains(profile.politicsName.lowercase()) -> SubjectCode.POLITICS
            else -> SubjectCode.MECH841
        }
    }

    private fun defaultSlot(subject: SubjectCode): String = when (subject) {
        SubjectCode.MATH1 -> "08:30"
        SubjectCode.MECH841 -> "14:30"
        SubjectCode.ENGLISH1 -> "19:00"
        SubjectCode.POLITICS -> "20:30"
    }

    fun encodePairingCode(settings: SyncSettings): String {
        val json = JSONObject().apply {
            put("v", 2)
            put("ghr", settings.githubRepo.trim())
            put("ght", settings.githubToken.trim())
            put("ghb", settings.githubBranch.trim().ifBlank { "main" })
            put("u", settings.supabaseUrl.trim())
            put("k", settings.supabaseAnonKey.trim())
            put("id", settings.userId.trim())
            put("ai", settings.webAiUrl.trim())
            put("spu", settings.subscribedPlanUrl.trim())
        }.toString()
        val b64 = Base64.getEncoder().encodeToString(json.toByteArray(StandardCharsets.UTF_8))
        return "KYANPAIR2:$b64"
    }

    fun decodePairingCode(rawCode: String): DecodedPairingConfig? {
        val clean = rawCode.trim()
        val payloadB64 = when {
            clean.startsWith("KYANPAIR2:") -> clean.removePrefix("KYANPAIR2:").trim()
            clean.startsWith("KYANPAIR1:") -> clean.removePrefix("KYANPAIR1:").trim()
            else -> return null
        }
        return runCatching {
            val bytes = Base64.getDecoder().decode(payloadB64)
            val obj = JSONObject(String(bytes, StandardCharsets.UTF_8))
            DecodedPairingConfig(
                githubRepo = obj.optString("ghr", ""),
                githubToken = obj.optString("ght", ""),
                githubBranch = obj.optString("ghb", "main").ifBlank { "main" },
                supabaseUrl = obj.optString("u", ""),
                supabaseAnonKey = obj.optString("k", ""),
                userId = obj.optString("id", ""),
                webAiUrl = obj.optString("ai", ""),
                subscribedPlanUrl = obj.optString("spu", "").ifBlank { obj.optString("planUrl", "") }
            )
        }.getOrNull()
    }
}
