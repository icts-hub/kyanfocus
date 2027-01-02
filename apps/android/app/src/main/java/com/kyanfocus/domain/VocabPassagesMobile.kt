package com.kyanfocus.domain

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

data class ContextVocabRecord(
    val id: String,
    val word: String,
    val familiarMeaning: String = "",
    val examMeaning: String,
    val example: String = "",
    val logicTip: String = "",
    val mastery: MasteryLevel = MasteryLevel.FUZZY,
    val intervalStep: Int = 0,
    val intervalDays: Int = 1,
    val reviewCount: Int = 0,
    val lastReviewedDate: String? = null,
    val nextReviewDate: String = LocalDate.now().toString()
)

data class PassageTargetWord(
    val word: String,
    val familiarMeaning: String = "",
    val examMeaning: String,
    val collocation: String = ""
)

data class PassageCheckQuestion(
    val stem: String,
    val options: List<String>,
    val correctIndex: Int,
    val explanation: String = ""
)

data class MobileVocabPassage(
    val id: String,
    val title: String,
    val zhTitle: String,
    val topic: String,
    val estimatedMinutes: Int = 5,
    val targetWords: List<PassageTargetWord>,
    val paragraphs: List<String>,
    val zhTranslation: List<String> = emptyList(),
    val checkQuestion: PassageCheckQuestion? = null,
    val isCustom: Boolean = false
)

data class FeynmanNoteMobile(
    val date: String,
    val bullets: List<String>,
    val reviewedNextDay: Boolean = false
)

data class MockExamRecordMobile(
    val id: String,
    val date: String,
    val presetId: String,
    val subject: SubjectCode,
    val title: String,
    val score: Int,
    val totalScore: Int,
    val overtimeMinutes: Int,
    val weakNote: String = ""
)

data class MobileFocusSession(
    val id: String,
    val taskTitle: String,
    val planDate: String,
    val subject: SubjectCode,
    val mode: String = "standard",
    val activityType: String = "practice",
    val plannedMinutes: Int,
    val actualSeconds: Int,
    val status: String = "completed",
    val startedAt: String,
    val endedAt: String,
    val interrupted: Boolean = false
)

/**
 * Offline 6-Passage Contextual Vocabulary Engine for Android (mirrors packages/scheduler-core/src/vocabPassages.mjs).
 * Weaves all 20 verified Kaoyan English-1 tricky words + 10 high-frequency academic words into real exam prose.
 */
object VocabPassagesMobile {

    val BUILTIN_PASSAGES: List<MobileVocabPassage> = listOf(
        MobileVocabPassage(
            id = "vp-tech-regulation",
            title = "Calibrating Algorithmic Oversight",
            zhTitle = "精准校准算法监管",
            topic = "科技监管",
            estimatedMinutes = 5,
            targetWords = listOf(
                PassageTargetWord("blanket", "毯子", "一刀切的；总括的", "impose a blanket ban"),
                PassageTargetWord("address", "地址；演讲", "着手解决；应对", "address structural flaws"),
                PassageTargetWord("conduct", "指挥；传导", "行为准则；组织实施", "code of conduct"),
                PassageTargetWord("design", "设计", "故意（by design）；企图", "occur by design"),
                PassageTargetWord("fuel", "燃料", "加剧；刺激；助长", "fuel public anxiety")
            ),
            paragraphs = listOf(
                "When automated decision systems misfire, lawmakers often face pressure to impose a blanket ban on emerging tools. Yet seasoned regulators warn that sweeping prohibitions rarely address the underlying data flaws that caused the failure in the first place.",
                "Instead, recent policy drafts emphasize enforceable standards of ethical conduct across engineering teams. Evidence suggests that several high-profile leaks did not stem from accidental bugs; rather, opaque tracking hooks were left enabled by design to boost engagement.",
                "While sensational headlines continue to fuel public anxiety, targeted audits offer a steadier path: they hold developers accountable without freezing genuine technical progress."
            ),
            zhTranslation = listOf(
                "当自动决策系统失灵时，立法者往往面临压力，要求对新兴工具实施“一刀切”的全面禁令。然而经验丰富的监管者警告称，粗暴的全面禁止很少能真正解决最初导致故障的底层数据缺陷。",
                "相反，近期的政策草案强调在工程团队中推行具有约束力的伦理行为准则。证据表明，几起备受关注的数据泄露并非源于偶然漏洞；恰恰相反，不透明的追踪接口是刻意为之，旨在拉高用户黏性。",
                "尽管耸人听闻的头条仍在不断加剧公众焦虑，但有针对性的审计提供了更稳健的路径：它既让开发者承担责任，又不至于冻结真正的技术进步。"
            ),
            checkQuestion = PassageCheckQuestion(
                stem = "Why do seasoned regulators caution against a \"blanket ban\"?",
                options = listOf(
                    "It fails to fix root data problems while risking useful innovation.",
                    "It makes ethical codes of conduct unnecessary for engineers.",
                    "It proves that data leaks always happen accidentally."
                ),
                correctIndex = 0,
                explanation = "转折句 Yet... 指出 blanket ban 无法解决底层缺陷（address flaws），末段强调定向审计可避免冻结进步。"
            )
        ),
        MobileVocabPassage(
            id = "vp-neuro-plasticity",
            title = "Sleep, Plasticity, and Complex Reasoning",
            zhTitle = "睡眠、神经可塑性与复杂推演",
            topic = "神经与认知",
            estimatedMinutes = 5,
            targetWords = listOf(
                PassageTargetWord("faculty", "院系；教员", "认知能力；机能", "impair critical faculty"),
                PassageTargetWord("plastic", "塑料", "可塑的；易改变适应的", "remain remarkably plastic"),
                PassageTargetWord("novel", "长篇小说", "新奇的；前所未有的", "a novel training regimen"),
                PassageTargetWord("yield", "产量", "产出（结果）；屈服让步", "yield measurable gains")
            ),
            paragraphs = listOf(
                "Students preparing for rigorous quantitative exams frequently sacrifice rest to log extra hours. Neuroscientists counter that chronic sleep loss selectively impairs the critical faculty required to spot hidden constraints in multi-step proofs.",
                "Encouragingly, adult cortical circuits remain far more plastic than twentieth-century textbooks once claimed. In longitudinal trials, a novel recall routine—forcing learners to reconstruct key derivations from blank paper before checking solutions—yielded measurable gains in retention within three weeks.",
                "Short, high-effort retrieval sessions rarely yield to the fatigue trap that turns passive video watching into an illusion of mastery."
            ),
            zhTranslation = listOf(
                "备战高强度数理考试的学生常常牺牲休息时间来堆砌额外学时。神经科学家反驳称，长期睡眠不足会选择性地削弱关键认知机能，使人难以察觉多步证明中的隐含条件。",
                "令人鼓舞的是，成年人的大脑皮层回路远比二十世纪教科书宣称的更具可塑性。在追踪实验中，一种新颖的提取训练——要求学习者在看答案前先在白纸上重构关键推导——在三周内就产出了可量化的记忆增益。",
                "短时、高强度的主动提取训练几乎不会屈服于疲劳陷阱，而那种陷阱往往会把被动刷视频变成“假性掌握”。"
            ),
            checkQuestion = PassageCheckQuestion(
                stem = "What does \"yield to\" in the final sentence most closely mean?",
                options = listOf(
                    "Produce extra statistical output",
                    "Give way to or fall victim to the fatigue trap",
                    "Replace blank-paper retrieval with video watching"
                ),
                correctIndex = 1,
                explanation = "上段 yielded gains 考“产出结果”，末段 yield to 考“屈服于/落入（疲劳陷阱）”。"
            )
        ),
        MobileVocabPassage(
            id = "vp-market-policy",
            title = "Fine Print and Eroding Trust",
            zhTitle = "保单细则与正在流失的信任",
            topic = "商业与保险",
            estimatedMinutes = 5,
            targetWords = listOf(
                PassageTargetWord("current", "当前的", "思潮；趋势；暗流", "a strong current of skepticism"),
                PassageTargetWord("policy", "政策", "保险单；处事原则", "insurance policy clauses"),
                PassageTargetWord("practice", "练习", "行业惯例；操作做法", "industry practices"),
                PassageTargetWord("appeal", "呼吁", "吸引力；上诉", "lose its appeal"),
                PassageTargetWord("reserve", "预订；储备", "矜持克制；保留意见", "greet with noticeable reserve")
            ),
            paragraphs = listOf(
                "A strong current of consumer skepticism has swept across retail finance over the past decade. Thousands of homeowners only discovered severe coverage gaps after filing claims under an insurance policy whose exclusions were buried in dense legal jargon.",
                "For years, legacy insurers defended these wording tactics as long-standing industry practices. Yet once comparison platforms exposed hidden deductibles, opaque bundles quickly lost their appeal among younger households.",
                "Although trade associations recently pledged simpler plain-language contracts, independent analysts greeted the voluntary charter with noticeable reserve, noting that past self-regulation rarely survived a single quarter of shrinking margins."
            ),
            zhTranslation = listOf(
                "过去十年间，一股强烈的消费者怀疑思潮席卷了零售金融领域。成千上万的房主直到提交索赔后才发现严重的保障缺口——他们投保的保险单将免责条款深埋在晦涩的法律术语中。",
                "多年来，传统保险公司将这些措辞策略辩解为由来已久的行业惯例。然而，一旦比价平台曝光了隐藏免赔额，不透明的捆绑方案很快就在年轻家庭中失去了吸引力。",
                "尽管行业协会近期承诺推出更简洁的平实语言合同，独立分析师仍对这份自愿公约抱有明显保留意见，指出过去的行业自律在利润率收窄的短短一个季度内就往往名存实亡。"
            ),
            checkQuestion = PassageCheckQuestion(
                stem = "How did independent analysts respond to the voluntary charter?",
                options = listOf(
                    "Cautiously, due to weak past self-regulation.",
                    "Enthusiastically, calling it a plain-language breakthrough.",
                    "By urging insurers to keep dense exclusions."
                ),
                correctIndex = 0,
                explanation = "with noticeable reserve 意为“带有明显保留/谨慎怀疑”，呼应后文对自律效果的质疑。"
            )
        ),
        MobileVocabPassage(
            id = "vp-energy-governance",
            title = "Rewiring the Regional Grid",
            zhTitle = "重塑区域电网治理",
            topic = "公共政策与能源",
            estimatedMinutes = 6,
            targetWords = listOf(
                PassageTargetWord("drive", "开车", "专项攻坚运动；内驱力", "a nationwide drive"),
                PassageTargetWord("succeed", "成功", "接替；继……之后", "succeed legacy plants"),
                PassageTargetWord("table", "桌子；表格", "搁置（美式议案）", "vote to table the bill"),
                PassageTargetWord("crop", "庄稼", "突然冒出（crop up）", "bottlenecks crop up"),
                PassageTargetWord("invest", "投资", "赋予（权力/权威）", "invest boards with authority"),
                PassageTargetWord("mean", "意思", "平均值（n.）；简陋的", "the sample mean")
            ),
            paragraphs = listOf(
                "A nationwide drive to modernize transmission lines is now underway as distributed renewables prepare to succeed aging coal plants. Predictably, supply-chain bottlenecks continue to crop up whenever rural substations wait months for high-voltage transformers.",
                "Even so, parliamentary committees refused to table the grid-reform bill until next winter. Instead, the amended statute invests regional engineering boards with binding authority to coordinate cross-provincial dispatch.",
                "Economists also warn that national averages distort local reality: while the sample mean for household electricity costs looks stable, remote industrial towns pay nearly double during winter peak loads."
            ),
            zhTranslation = listOf(
                "随着分布式可再生能源准备接替老旧煤电厂，一场全国性的输电线路现代化攻坚运动正全面展开。不出所料，每当农村变电站为高压变压器苦等数月时，供应链瓶颈便会突然冒出。",
                "即便如此，议会委员会仍拒绝将电网改革法案搁置到明年冬天。相反，修订后的法案赋予区域工程委员会具有约束力的权威，以统筹跨省调度。",
                "经济学家还警告称，全国平均数会扭曲局部现实：尽管居民用电成本的样本均值看似平稳，但偏远工业城镇在冬季负荷高峰期支付的电价几乎翻倍。"
            ),
            checkQuestion = PassageCheckQuestion(
                stem = "What does the amended statute do according to paragraph 2?",
                options = listOf(
                    "Postpones grid modernization until next winter.",
                    "Grants regional boards enforceable dispatch authority.",
                    "Equalizes winter electricity prices using the sample mean."
                ),
                correctIndex = 1,
                explanation = "invests A with B = 赋予 A 以 B（约束力权威）。"
            )
        ),
        MobileVocabPassage(
            id = "vp-empirical-consensus",
            title = "When Consensus Meets Scrutiny",
            zhTitle = "当学术共识遭遇严格审视",
            topic = "学术方法论",
            estimatedMinutes = 5,
            targetWords = listOf(
                PassageTargetWord("empirical", "经验的", "实证的；以实验数据为依据的", "empirical evidence"),
                PassageTargetWord("consensus", "一致", "学界共识", "emerging consensus"),
                PassageTargetWord("scrutiny", "细看", "严格审查；审视", "withstand intense scrutiny"),
                PassageTargetWord("undermine", "在下面挖", "暗中削弱；动摇", "undermine credibility"),
                PassageTargetWord("pragmatic", "实际的", "务实的；注重实效的", "a pragmatic framework")
            ),
            paragraphs = listOf(
                "Scientific credibility rests on a demanding principle: even a comfortable textbook consensus must withstand intense scrutiny whenever new empirical measurements arrive. Selective reporting of favorable trials does more than skew one journal issue; it gradually undermines public trust in the entire discipline.",
                "To curb replication failures, several editorial boards have adopted a pragmatic safeguard—requiring authors to register experimental protocols and share raw datasets prior to peer review. Far from slowing discovery, transparent verification filters out noisy claims early."
            ),
            zhTranslation = listOf(
                "科学公信力建立在一个严苛的原则之上：每当新的实证测量数据出现，即便是令人安心的教科书共识也必须经受严格审视。选择性汇报有利实验结果不仅会扭曲某一期期刊，更会逐步动摇公众对整个学科的信任。",
                "为了遏制复现失败，多个期刊编委会采取了务实的保障措施——要求作者在同行评审前预先注册实验方案并共享原始数据集。透明核验非但没有拖慢科学发现，反而提前过滤掉了噪声结论。"
            ),
            checkQuestion = PassageCheckQuestion(
                stem = "What is the author's attitude toward pre-registering protocols?",
                options = listOf(
                    "Supportive, because it filters unreliable claims early.",
                    "Skeptical, because it slows down discovery.",
                    "Indifferent, because consensus rarely changes."
                ),
                correctIndex = 0,
                explanation = "Far from slowing discovery, transparent verification filters out noisy claims early 明确表态支持。"
            )
        ),
        MobileVocabPassage(
            id = "vp-engineering-resilience",
            title = "Precision Mechanisms Under Volatile Loads",
            zhTitle = "波动载荷下的精密机构韧性",
            topic = "工程创新",
            estimatedMinutes = 5,
            targetWords = listOf(
                PassageTargetWord("volatile", "挥发的", "剧烈波动的；不稳定的", "volatile torque loads"),
                PassageTargetWord("mitigate", "减轻", "缓解；削弱（风险/冲击）", "mitigate cyclic shock"),
                PassageTargetWord("catalyst", "催化剂", "推动变革的契机/促成因素", "act as a catalyst"),
                PassageTargetWord("paradigm", "范例", "范式；主流模式", "shift the design paradigm"),
                PassageTargetWord("incentive", "激励", "经济动因；诱因", "strong financial incentive")
            ),
            paragraphs = listOf(
                "High-speed manufacturing lines routinely endure volatile torque loads that accelerate gear wear and fatigue failure. Traditional remedies relied on oversized flywheels to mitigate cyclic shock, yet adding heavy steel components raised energy bills across entire plants.",
                "Rising electricity costs acted as a powerful catalyst to shift this design paradigm. With a clear financial incentive to trim wasted mass, mechanical engineers now pair lightweight cam profiles with closed-loop sensors that dampen vibration before it reaches critical bearings."
            ),
            zhTranslation = listOf(
                "高速生产线经常承受剧烈波动的扭矩载荷，加速齿轮磨损与疲劳失效。传统补救措施依赖超大飞轮来缓解周期性冲击，但增加厚重钢制部件推高了整个工厂的能耗账单。",
                "不断攀升的电费成了推动这一设计范式转变的强力催化剂。在削减冗余质量的明确经济动因驱使下，机械工程师如今将轻量化凸轮轮廓与闭环传感器结合，在振动传至关键轴承前就将其衰减。"
            ),
            checkQuestion = PassageCheckQuestion(
                stem = "What triggered the shift away from oversized steel flywheels?",
                options = listOf(
                    "Rising energy costs created a financial motive for lighter designs.",
                    "Closed-loop sensors eliminated cyclic torque loads completely.",
                    "Traditional flywheels failed to slow down gear fatigue."
                ),
                correctIndex = 0,
                explanation = "第二段明确指出电费上升作为 catalyst 带来削减质量的 financial incentive。"
            )
        )
    )

    fun seedDefaultContextVocab(today: LocalDate = LocalDate.now()): List<ContextVocabRecord> {
        return ExamBanksMobile.ENGLISH1_TRICKY_CARDS.mapIndexed { idx, c ->
            val wordOnly = c.title.substringBefore("（").trim()
            val familiar = c.title.substringAfter("常见：", "").substringBefore("）").trim()
            ContextVocabRecord(
                id = c.id,
                word = wordOnly,
                familiarMeaning = familiar,
                examMeaning = c.answer,
                example = c.prompt,
                logicTip = c.note,
                mastery = MasteryLevel.FUZZY,
                intervalStep = 0,
                intervalDays = 1,
                reviewCount = 0,
                lastReviewedDate = null,
                nextReviewDate = today.plusDays((idx / 4).toLong()).toString()
            )
        }
    }

    fun stemVariants(baseWord: String): Set<String> {
        val w = baseWord.trim().lowercase()
        if (w.isEmpty()) return emptySet()
        val out = linkedSetOf(w, "${w}s", "${w}es", "${w}ed", "${w}ing", "${w}d")
        if (w.endsWith("y") && w.length > 2) {
            out += "${w.dropLast(1)}ies"
            out += "${w.dropLast(1)}ied"
        }
        if (w.endsWith("e") && w.length > 2) {
            out += "${w.dropLast(1)}ing"
        }
        if (Regex("^[a-z]*[aeiou][bcdfghlmnprstvz]$").matches(w)) {
            val last = w.last()
            out += "$w${last}ed"
            out += "$w${last}ing"
        }
        return out
    }

    fun extractSentenceForWord(paragraph: String, word: String): String {
        val clean = paragraph.trim()
        if (clean.isEmpty()) return ""
        val sentences = clean.split(Regex("(?<=[.!?])\\s+"))
        val lower = word.trim().lowercase()
        return (sentences.firstOrNull { it.lowercase().contains(lower) } ?: sentences.firstOrNull() ?: clean).trim()
    }

    fun buildAiPassagePrompt(words: List<ContextVocabRecord>): String {
        val picked = words.take(8).joinToString("、") { "${it.word}（考义：${it.examMeaning}）" }
            .ifBlank { "address（解决）、blanket（一刀切的）、reserve（保留意见）、yield（产出/让步）、practice（行业惯例）" }
        return """
你是一位资深考研英语一阅读命题专家。请用下方目标词汇写一篇 130–160 词的《经济学人》/考研英语一真题风格短文，让我通过真实语境记住这些词的考研高频义：

【必须自然嵌入的目标词】：$picked

请直接输出单个 JSON 代码块（不要额外废话）：
```json
{
  "title": "English Title",
  "zhTitle": "中文标题",
  "topic": "题材标签",
  "targetWords": [
    { "word": "原形词", "familiarMeaning": "常见义", "examMeaning": "本文考研考义", "collocation": "文中短语搭配" }
  ],
  "paragraphs": ["Paragraph 1...", "Paragraph 2..."],
  "zhTranslation": ["第一段精准译文...", "第二段精准译文..."],
  "checkQuestion": {
    "stem": "1道同义改写理解题题干",
    "options": ["选项A", "选项B", "选项C"],
    "correctIndex": 0,
    "explanation": "一句话解析"
  }
}
```
        """.trimIndent()
    }

    fun parseImportedPassage(
        rawInput: String,
        knownVocab: List<ContextVocabRecord>
    ): MobileVocabPassage? {
        val text = rawInput.trim()
        if (text.isEmpty()) return null

        val fenced = Regex("```(?:json)?\\s*([\\s\\S]*?)```", RegexOption.IGNORE_CASE).find(text)
        val candidate = (fenced?.groupValues?.getOrNull(1) ?: text).trim()
        if (candidate.startsWith("{")) {
            val fromJson = runCatching {
                val obj = JSONObject(candidate)
                val pArr = obj.optJSONArray("paragraphs") ?: return@runCatching null
                val paragraphs = (0 until pArr.length()).mapNotNull { i ->
                    pArr.optString(i, "").trim().takeIf { it.isNotEmpty() }
                }
                if (paragraphs.isEmpty()) return@runCatching null
                val twArr = obj.optJSONArray("targetWords")
                val parsedTargets = mutableListOf<PassageTargetWord>()
                if (twArr != null) {
                    for (i in 0 until twArr.length()) {
                        val t = twArr.optJSONObject(i) ?: continue
                        val w = t.optString("word", "").trim()
                        if (w.isNotEmpty()) {
                            parsedTargets += PassageTargetWord(
                                word = w,
                                familiarMeaning = t.optString("familiarMeaning", "常见义"),
                                examMeaning = t.optString("examMeaning", "语境考义"),
                                collocation = t.optString("collocation", "")
                            )
                        }
                    }
                }
                val zhArr = obj.optJSONArray("zhTranslation")
                val zhList = if (zhArr != null) {
                    (0 until zhArr.length()).mapNotNull { i -> zhArr.optString(i, "").trim().takeIf { it.isNotEmpty() } }
                } else emptyList()

                val cqObj = obj.optJSONObject("checkQuestion")
                val cq = if (cqObj != null && cqObj.optString("stem").isNotBlank()) {
                    val optArr = cqObj.optJSONArray("options")
                    val opts = if (optArr != null) (0 until optArr.length()).map { optArr.optString(it) } else emptyList()
                    if (opts.size >= 2) {
                        PassageCheckQuestion(
                            stem = cqObj.optString("stem"),
                            options = opts,
                            correctIndex = cqObj.optInt("correctIndex", 0),
                            explanation = cqObj.optString("explanation", "")
                        )
                    } else null
                } else null

                MobileVocabPassage(
                    id = obj.optString("id", "").ifBlank { "vp-custom-${System.currentTimeMillis()}" },
                    title = obj.optString("title", "Custom Kaoyan Passage"),
                    zhTitle = obj.optString("zhTitle", "自定义语境精读"),
                    topic = obj.optString("topic", "导入短文"),
                    estimatedMinutes = (paragraphs.joinToString(" ").split(Regex("\\s+")).size / 35).coerceAtLeast(3),
                    targetWords = parsedTargets.ifEmpty { autoMatchKnown(paragraphs.joinToString(" "), knownVocab) },
                    paragraphs = paragraphs,
                    zhTranslation = zhList,
                    checkQuestion = cq,
                    isCustom = true
                )
            }.getOrNull()
            if (fromJson != null) return fromJson
        }

        val blocks = text.split(Regex("\\n{2,}")).map { it.trim() }.filter { it.isNotEmpty() }
        if (blocks.isEmpty()) return null
        val looksLikeTitle = blocks.size > 1 && blocks.first().length <= 90 && !blocks.first().endsWith(".")
        val title = if (looksLikeTitle) blocks.first() else "外刊 / 真题语境精读"
        val paragraphs = if (looksLikeTitle) blocks.drop(1) else blocks
        return MobileVocabPassage(
            id = "vp-custom-${System.currentTimeMillis()}",
            title = title,
            zhTitle = "外刊 / 真题精读",
            topic = "导入短文",
            estimatedMinutes = (paragraphs.joinToString(" ").split(Regex("\\s+")).size / 35).coerceAtLeast(3),
            targetWords = autoMatchKnown(paragraphs.joinToString(" "), knownVocab),
            paragraphs = paragraphs,
            isCustom = true
        )
    }

    private fun autoMatchKnown(fullText: String, knownVocab: List<ContextVocabRecord>): List<PassageTargetWord> {
        val lower = fullText.lowercase()
        val seen = mutableSetOf<String>()
        val result = mutableListOf<PassageTargetWord>()
        for (item in knownVocab) {
            val base = item.word.trim().lowercase()
            if (base.isEmpty() || !seen.add(base)) continue
            val hit = stemVariants(base).any { v -> Regex("\\b$v\\b").containsMatchIn(lower) }
            if (hit) {
                result += PassageTargetWord(
                    word = item.word,
                    familiarMeaning = item.familiarMeaning,
                    examMeaning = item.examMeaning
                )
            }
        }
        return result
    }

    fun passageToJson(p: MobileVocabPassage): JSONObject = JSONObject().apply {
        put("id", p.id)
        put("title", p.title)
        put("zhTitle", p.zhTitle)
        put("topic", p.topic)
        put("estimatedMinutes", p.estimatedMinutes)
        put("isCustom", p.isCustom)
        put("targetWords", JSONArray().apply {
            p.targetWords.forEach { tw ->
                put(JSONObject().apply {
                    put("word", tw.word)
                    put("familiarMeaning", tw.familiarMeaning)
                    put("examMeaning", tw.examMeaning)
                    put("collocation", tw.collocation)
                })
            }
        })
        put("paragraphs", JSONArray().apply { p.paragraphs.forEach { put(it) } })
        put("zhTranslation", JSONArray().apply { p.zhTranslation.forEach { put(it) } })
        if (p.checkQuestion != null) {
            put("checkQuestion", JSONObject().apply {
                put("stem", p.checkQuestion.stem)
                put("options", JSONArray().apply { p.checkQuestion.options.forEach { put(it) } })
                put("correctIndex", p.checkQuestion.correctIndex)
                put("explanation", p.checkQuestion.explanation)
            })
        }
    }

    fun passageFromJson(obj: JSONObject): MobileVocabPassage? {
        return parseImportedPassage(obj.toString(), emptyList())
    }
}
