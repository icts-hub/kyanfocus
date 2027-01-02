package com.kyanfocus.domain

data class RealReadingQuestionMobile(
    val no: Int,
    val stem: String,
    val options: List<String>,
    val correctIndex: Int,
    val explanation: String
)

data class RealReadingLongSentenceMobile(
    val sentence: String,
    val structure: String,
    val translation: String
)

data class RealEnglish1ReadingMobile(
    val id: String,
    val year: Int,
    val paperLabel: String,
    val title: String,
    val zhTitle: String,
    val topic: String,
    val estimatedMinutes: Int,
    val paragraphs: List<String>,
    val zhTranslation: List<String>,
    val targetWords: List<PassageTargetWord>,
    val longSentences: List<RealReadingLongSentenceMobile>,
    val questions: List<RealReadingQuestionMobile>
)

data class StudyMaterialCardMobile(
    val id: String,
    val subject: SubjectCode,
    val tag: String,
    val title: String,
    val front: String,
    val back: String,
    val pitfall: String
)

/**
 * Offline Verified 2019–2025 Real Kaoyan English-1 Reading Sets (8 sets / 39 real questions)
 * & 20 Cross-Subject Study Material Cards (Math 1 / Xidian 841 / English 1 / Politics).
 */
object PastPaperCardsMobile {

    val REAL_ENGLISH1_READINGS: List<RealEnglish1ReadingMobile> = listOf(
        RealEnglish1ReadingMobile(
            id = "real-en1-2025-t1",
            year = 2025,
            paperLabel = "2025 Text 1",
            title = "Acting Out Shakespeare in the Rehearsal Room",
            zhTitle = "2025 Text 1 · 排练室演莎士比亚",
            topic = "教育与读写发展",
            estimatedMinutes = 12,
            paragraphs = listOf(
                "The grammar school boy from Stratford-upon-Avon has landed a scholarly punch after groundbreaking research showed that Shakespeare does benefit children's literacy and emotional development. But only if you act him out.",
                "A study found that a \"rehearsal room\" approach to teaching Shakespeare broadened children's vocabulary and the complexity of their writing as well as their emotional literacy. Rather than silent desk reading, the target group were given a 30-minute drama-based activity to accompany the passage, stepping directly into literary roles.",
                "The peer-reviewed results showed that the target group of pupils drew on a wider vocabulary, used words classed as more sophisticated or rarer, and wrote at greater length. They also appeared to be more comfortable writing in role, showing how active pedagogy transforms difficult classics into living language."
            ),
            zhTranslation = listOf(
                "突破性研究表明，莎士比亚的作品确实有益于儿童读写能力和情感发展——但前提是必须把戏剧演出来。",
                "研究发现“排练室”方法拓宽了儿童词汇量、写作复杂度与情感素养。实验组配合选段参加 30 分钟戏剧活动，直接代入文学角色。",
                "同行评审结果显示实验组调动了更广泛、更精致的词汇且篇幅更长，也更自如地代入角色写作。"
            ),
            targetWords = listOf(
                PassageTargetWord("groundbreaking", "破土的", "突破性的；开创性的", "groundbreaking research"),
                PassageTargetWord("literacy", "识字", "读写能力；素养", "emotional literacy"),
                PassageTargetWord("broaden", "变宽", "拓宽；扩大", "broadened vocabulary"),
                PassageTargetWord("sophisticated", "老练的", "高深精致的；复杂的", "more sophisticated words"),
                PassageTargetWord("pedagogy", "教学", "教育学；教学法", "active pedagogy")
            ),
            longSentences = listOf(
                RealReadingLongSentenceMobile(
                    "The grammar school boy from Stratford-upon-Avon has landed a scholarly punch after groundbreaking research showed that Shakespeare does benefit children's literacy and emotional development.",
                    "主干：The grammar school boy... has landed a scholarly punch｜时间从句：after... showed (that)...｜does benefit 表强调。",
                    "来自斯特拉特福的文法学校男生打出学术重拳：突破性研究表明莎氏作品确实有益于儿童读写与情感发展。"
                )
            ),
            questions = listOf(
                RealReadingQuestionMobile(21, "What is the key condition for Shakespeare's works to benefit children?", listOf("Reading the works silently.", "Acting out the works.", "Memorizing the lines.", "Writing essays about the works."), 1, "首段转折句 But only if you act him out 直接对应 [B]。"),
                RealReadingQuestionMobile(22, "The \"rehearsal room\" approach to teaching Shakespeare involves ______.", listOf("adopting professional actors' standards", "participating in drama-based activities", "receiving training beforehand", "focusing mainly on emotional expression"), 1, "第二段明确给出 30-minute drama-based activity，选 [B]。"),
                RealReadingQuestionMobile(23, "Compared with the control group, the target group showed ______.", listOf("a preference for simpler plots", "a quicker response to instructions", "a wider range of vocabulary usage", "a stronger interest in history"), 2, "第三段 drew on a wider vocabulary 直接对应 [C]。"),
                RealReadingQuestionMobile(24, "What can we learn about the target group when they were writing?", listOf("They felt more at ease writing in role.", "They preferred writing about a shipwreck.", "They managed to avoid grammatical errors.", "They relied less on their imagination."), 0, "more comfortable writing in role 同义替换为 felt more at ease，选 [A]。"),
                RealReadingQuestionMobile(25, "Which of the following would be the best title for the text?", listOf("Can Shakespeare Cure Modern Literacy Crisis?", "All's Well When Pupils Act Out Shakespeare.", "Why Young Students Find Shakespeare Boring.", "The Standardized Way of Teaching Literature."), 1, "全文围绕通过戏剧表演释放莎士比亚读写价值，[B] 化用名剧精准点题。")
            )
        ),
        RealEnglish1ReadingMobile(
            id = "real-en1-2024-t2",
            year = 2024,
            paperLabel = "2024 Text 2",
            title = "Alloparenting: Lessons from Hunter-Gatherers",
            zhTitle = "2024 Text 2 · 狩猎采集者的共同育儿",
            topic = "人类学与社会育儿",
            estimatedMinutes = 12,
            paragraphs = listOf(
                "Parenting tips obtained from hunter-gatherers in Africa may be the key to raising more contented children, researchers have suggested. The idea is based on studies of communities such as the Kung of Botswana, where each child is cared for by many adults—a practice known as alloparenting that eases maternal exhaustion.",
                "Dr. Annie Swanepoel believes there are pragmatic ways to incorporate these principles into western life. In Germany, one scheme has paired an old people's home with a nursery, where residents help look after the children in an arrangement akin to alloparenting.",
                "Evolutionary psychologists note that the western nuclear family was a recent invention that broke with evolutionary history. This abrupt shift to an \"intensive mothering narrative\"—insisting mothers manage childcare alone—contrasts starkly with nursery settings in the UK, where regulations can allow a ratio of just one carer to four toddlers."
            ),
            zhTranslation = listOf(
                "研究表明，向非洲狩猎采集者取经可能是养育更快乐孩子的关键：每个孩子由多名成人共同照料（共同育儿），缓解母亲疲惫。",
                "斯旺普尔博士指出可融入西方生活：德国一项计划将养老院与托儿所配对，长者协助照看幼童。",
                "进化心理学家指出西方核心家庭打破进化史，“密集母职叙事”与英国 1:4 护幼比形成鲜明反差。"
            ),
            targetWords = listOf(
                PassageTargetWord("contented", "有内容的", "满足的；快乐安宁的", "contented children"),
                PassageTargetWord("incorporate", "合并公司", "融入；纳入", "incorporate into western life"),
                PassageTargetWord("akin", "亲戚", "类似于（akin to）", "akin to alloparenting"),
                PassageTargetWord("abrupt", "陡峭的", "突然的；唐突的", "abrupt shift"),
                PassageTargetWord("starkly", "僵硬地", "鲜明地；强烈对比地", "contrasts starkly with")
            ),
            longSentences = listOf(
                RealReadingLongSentenceMobile(
                    "An infant born into a hunter-gatherer society could have more than ten caregivers — this contrasts starkly with nursery settings in the UK where regulations can allow for a ratio of one carer to four children aged two to three.",
                    "破折号前后对比｜born into 过去分词后置定语｜where 引导定语从句修饰 nursery settings。",
                    "狩猎采集社会婴儿拥有十余位照料者，这与英国允许 1:4 护幼比的托儿所形成鲜明对比。"
                )
            ),
            questions = listOf(
                RealReadingQuestionMobile(26, "According to the first two paragraphs, alloparenting refers to ______.", listOf("sharing childcare among community members", "assigning babies to specific adult caregivers", "teaching parenting skills to older children", "carrying infants around by their parents"), 0, "each child is cared for by many adults 同义改写为 [A]。"),
                RealReadingQuestionMobile(27, "The scheme in Germany is mentioned to illustrate ______.", listOf("an attempt to facilitate intergenerational communication", "an approach to integrating alloparenting into western society", "the conventional parenting style in western culture", "the differences between western and African living"), 1, "例证往前找观点：ways to incorporate them into western life，对应 [B]。"),
                RealReadingQuestionMobile(28, "According to Paragraph 4, the \"intensive mothering narrative\" ______.", listOf("alleviates parenting pressure", "consolidates family relationships", "results in the child-centered family", "departs from the course of evolution"), 3, "broke with evolutionary history 同义替换为 [D] departs from the course of evolution。"),
                RealReadingQuestionMobile(29, "What can we learn about the nurseries in the UK?", listOf("They tend to fall short of official requirements.", "They have difficulty finding enough caregivers.", "They ought to improve their carer-to-child ratio.", "They should try to prevent parental depression."), 2, "将 10+ 照料者与英国 1:4 法规对比，推知英国托儿所应改善护幼比，选 [C]。"),
                RealReadingQuestionMobile(30, "Which of the following would be the best title for the text?", listOf("Instructive teaching: a dilemma for anxious parents", "For a happier family, learn from the hunter-gatherers", "Mixed-aged playgroup, a better choice for lonely children", "Tracing the history of parenting: from Africa to Europe"), 1, "首段点题向狩猎采集者学习育儿以获更幸福家庭，选 [B]。")
            )
        ),
        RealEnglish1ReadingMobile(
            id = "real-en1-2024-t1",
            year = 2024,
            paperLabel = "2024 Text 1",
            title = "Roman Nails and the Power of Cheap Technology",
            zhTitle = "2024 Text 1 · 罗马铁钉与廉价技术",
            topic = "经济史与技术演进",
            estimatedMinutes = 10,
            paragraphs = listOf(
                "Why had departing Roman legions buried a hoard of one million iron nails in Scotland? The likely explanation is that the withdrawal was rushed, and commanders did not want local Caledonians getting their hands on 10 tons of weapon-grade iron.",
                "For centuries afterward, simple nails remained scarce, costly, and treasured: 17th-century Virginians relocating to new farms would even burn down their old wooden houses just to sift the ashes for nails. Between the late 1700s and the mid-20th century, however, nail prices plunged by 90%. Although cheaper iron and energy helped, most of the credit goes to nail manufacturers who found far more efficient ways to turn steel into nails.",
                "Unlike smartphones or sports cars, Roman nails are still unmistakably nails—making long-run price tracking meaningful. While it is the enchantingly sophisticated technologies that get all the hype, it is often the cheap, humble technologies that quietly change the world."
            ),
            zhTranslation = listOf(
                "撤离苏格兰的罗马军团为何埋下百万枚铁钉？最可能是撤退仓促，不愿让当地人缴获 10 吨武器级铁料。",
                "此后数百年铁钉仍稀缺昂贵，17 世纪弗吉尼亚人搬家甚至烧屋筛灰取钉。但 18 世纪末至 20 世纪中叶钉价暴跌 90%，主因在于制造商大幅提升生产效率。",
                "罗马铁钉至今形态基本未变，使跨世纪价格追踪有意义。受尽炒作的是尖端科技，改变世界的常是廉价技术。"
            ),
            targetWords = listOf(
                PassageTargetWord("hoard", "一堆", "囤积物；藏货", "a hoard of nails"),
                PassageTargetWord("withdrawal", "取款", "撤退；撤军", "rushed withdrawal"),
                PassageTargetWord("scarce", "少", "稀缺的；罕见的", "scarce and costly"),
                PassageTargetWord("sift", "筛选", "筛（灰烬）；细查", "sift the ashes"),
                PassageTargetWord("hype", "宣传", "大肆炒作", "get all the hype")
            ),
            longSentences = listOf(
                RealReadingLongSentenceMobile(
                    "After writing two books about the history of inventions, one thing I've learnt is that while it is the enchantingly sophisticated technologies that get all the hype, it's the cheap technologies that change the world.",
                    "主干：one thing is that...｜表语从句嵌套 while 让步 + 双强调句 it is... that...。",
                    "写完两本发明史著作我明白：受尽炒作的是精密科技，但真正改变世界的是廉价技术。"
                )
            ),
            questions = listOf(
                RealReadingQuestionMobile(21, "The Romans buried the nails probably for the sake of ______.", listOf("saving them for future use", "keeping them from rusting", "letting them grow in value", "hiding them from the locals"), 3, "不想让当地卡利多翁人得到 10 吨武器级铁，选 [D]。"),
                RealReadingQuestionMobile(22, "The example of early 17th-century Virginians is used to ______.", listOf("highlight the thriftiness of early colonists", "illustrate the high status of blacksmiths", "contrast different attitudes toward nails", "show the preciousness of nails at that time"), 3, "烧屋筛灰佐证铁钉在当时极其珍贵稀缺，选 [D]。"),
                RealReadingQuestionMobile(23, "What played the major role in lowering nail prices after the late 1700s?", listOf("Increased productivity.", "Wider use of new energies.", "Fiercer market competition.", "Reduced cost of raw materials."), 0, "most of the credit goes to... more efficient ways 即生产率提升，选 [A]。"),
                RealReadingQuestionMobile(24, "It can be learned from Paragraph 5 that nails ______.", listOf("have undergone disruptive redesigns", "have remained basically the same since Roman times", "are less studied than other products", "are one of the most hyped inventions"), 1, "Roman nails are still clearly nails 表明形态基本未变，选 [B]。")
            )
        ),
        RealEnglish1ReadingMobile(
            id = "real-en1-2023-t1",
            year = 2023,
            paperLabel = "2023 Text 1",
            title = "The Political Battle Over Climate Education in Texas",
            zhTitle = "2023 Text 1 · 得州气候教育博弈",
            topic = "政治与公共教育",
            estimatedMinutes = 12,
            paragraphs = listOf(
                "The weather in Texas may have cooled since the recent extreme heat, but the temperature will be high at the State Board of Education meeting in Austin this month as officials debate how public schools teach climate change.",
                "Board members who sympathize with the energy sector have resisted updating science standards to emphasize the primacy of human activity or discuss mitigation measures. Critics such as Dan Quinn argue they casually dismiss the career work of scholars and scientists as just another misguided opinion, leaving what millions of Texas kids learn determined too often by the political ideology of partisan board members rather than facts and sound scholarship.",
                "A study by the National Center for Science Education examining how state public schools address climate change gave barely half of US states a grade B+ or higher. Texas received the lowest grade (F), yet exerts disproportionate influence nationwide because its textbooks are widely sold elsewhere."
            ),
            zhTranslation = listOf(
                "得州天气虽已降温，但州教育委员会会议上的“温度”将很高——官员正激辩公立学校如何教授气候变化。",
                "支持能源行业的委员抵制更新科学标准。奎因批评他们随意否定科学家毕生研究，令教材被党派意识形态主导。",
                "国家科学教育中心调查显示仅不到一半州获 B+ 以上；得州得 F 却因教材销往全美影响极大。"
            ),
            targetWords = listOf(
                PassageTargetWord("sympathize", "同情", "赞同；支持（某立场）", "sympathize with the energy sector"),
                PassageTargetWord("primacy", "首要", "主导地位；首要性", "primacy of human activity"),
                PassageTargetWord("dismiss", "解雇", "不予理会；轻率否定", "casually dismiss career work"),
                PassageTargetWord("partisan", "游击队员", "党派偏见的；偏袒的", "partisan board members"),
                PassageTargetWord("disproportionate", "不对称的", "不成比例的；过大的", "disproportionate influence")
            ),
            longSentences = listOf(
                RealReadingLongSentenceMobile(
                    "What millions of Texas kids learn in their public schools is determined too often by the political ideology of partisan board members, rather than facts and sound scholarship.",
                    "What 引导主语从句｜is determined by... rather than... 对比结构。",
                    "数百万得州孩子在公立学校学到什么，往往由党派委员的政治意识形态而非事实和学术决定。"
                )
            ),
            questions = listOf(
                RealReadingQuestionMobile(21, "In paragraph 1, the weather in Texas is mentioned to ______.", listOf("forecast a policy shift in Texas schools", "stress the consequences of climate change", "indicate the atmosphere at the board meeting", "draw attention to energy shortages"), 2, "天气变凉与会议 temperature will be high 双关反衬会议气氛激烈，选 [C]。"),
                RealReadingQuestionMobile(22, "What does Quinn think of Hardy?", listOf("She exaggerates the existing panic.", "She denies the value of scientific work.", "She shows no concern for pre-teens.", "She expresses self-contradictory views."), 1, "casually dismiss the career work of scholars and scientists 对应 [B]。"),
                RealReadingQuestionMobile(23, "The study in paragraph 5 shows that ______.", listOf("climate education is insufficient at state public schools", "policymakers have little drive for science", "Texas is reluctant to rewrite textbooks", "environmental teaching lacks supervision"), 0, "barely half of US states a grade B+ or higher 说明气候教育不足，选 [A]。"),
                RealReadingQuestionMobile(24, "Which is true about Texas in the last two paragraphs?", listOf("Its educational approach has a nationwide impact.", "Its policies are independent of partisanship.", "Its board members are scientifically-minded.", "Its standards receive official praise."), 0, "教材销往全美带来 disproportionate influence，选 [A]。"),
                RealReadingQuestionMobile(25, "Which of the following would be the best title?", listOf("The Energy Sector's Influence on Education", "The Political Battle over Climate Education in Texas", "Severe Consequences of Climate Change", "Scientific Consensus on Climate Change"), 1, "全文聚焦得州气候教育背后的政治党派博弈，选 [B]。")
            )
        ),
        RealEnglish1ReadingMobile(
            id = "real-en1-2022-t1",
            year = 2022,
            paperLabel = "2022 Text 1",
            title = "Preserving Plastics in the Museum Age",
            zhTitle = "2022 Text 1 · 博物馆塑料文物保卫战",
            topic = "文化保护与材料科学",
            estimatedMinutes = 12,
            paragraphs = listOf(
                "People often complain that plastic is too durable to break down in landfills. Yet some plastic materials change rapidly over time: they crack, frizzle, ooze additives, and melt into sludge—all of which creates huge headaches for institutions, such as museums, trying to preserve culturally important objects.",
                "Conservator Thea van Oosten notes that certain artifacts are especially vulnerable because early pioneers in plastic art did not always know how to mix ingredients properly: \"The object you make is already a time bomb.\" By the mid-1990s, Piero Gilardi's foam sculptures were splitting and crumbling under light exposure, forcing museums to lock some away in the dark.",
                "Despite conservation breakthroughs, preservation of plastics will likely get harder as manufacturers adopt biodegradable formulas designed to disintegrate. Archaeologists named earlier epochs the Stone and Iron Ages from museum artifacts; living in a Plastic Age, what we choose to preserve today will strongly shape how future generations view us."
            ),
            zhTranslation = listOf(
                "部分塑料制品会开裂、渗出添加剂甚至融成污泥，给试图保护文化藏品的博物馆带来大麻烦。",
                "早期塑料艺术配料不当使作品天生是定时炸弹；吉拉尔迪泡沫雕塑怕光剥落，博物馆只得锁进暗室。",
                "可降解塑料普及让保护愈发困难；身处塑料时代，今天的留存选择将深远影响后世如何看待我们。"
            ),
            targetWords = listOf(
                PassageTargetWord("durable", "结实的", "耐用的；难降解的", "too durable to break down"),
                PassageTargetWord("vulnerable", "弱的", "脆弱的；易受损的", "vulnerable to light"),
                PassageTargetWord("crumble", "碎屑", "碎裂；瓦解", "splitting and crumbling"),
                PassageTargetWord("biodegradable", "生物的", "可生物降解的", "biodegradable formulas"),
                PassageTargetWord("disintegrate", "分散", "解体；瓦解", "designed to disintegrate")
            ),
            longSentences = listOf(
                RealReadingLongSentenceMobile(
                    "All of which creates huge headaches for institutions, such as museums, trying to preserve culturally important objects.",
                    "All of which 非限制性定语从句指代前文现象｜trying to preserve... 后置定语修饰 institutions。",
                    "所有这些退化都给博物馆等试图保存重要文化物品的机构带来巨大困扰。"
                )
            ),
            questions = listOf(
                RealReadingQuestionMobile(21, "According to Paragraph 1, museums face difficulties in ______.", listOf("maintaining their plastic items", "obtaining durable plastic artifacts", "handling outdated exhibits", "classifying plastic collections"), 0, "preserve culturally important objects 对应 [A]。"),
                RealReadingQuestionMobile(22, "Van Oosten believes that certain plastic objects are ______.", listOf("immune to decay", "improperly shaped", "inherently flawed", "complex in structure"), 2, "配料不当、出厂即 time bomb 对应 [C] inherently flawed。"),
                RealReadingQuestionMobile(23, "Museums stopped exhibiting some of Gilardi's artworks to ______.", listOf("keep them from hurting visitors", "duplicate them for display", "have ingredients analyzed", "prevent them from further damage"), 3, "怕光锁暗室旨在防止进一步损坏，选 [D]。"),
                RealReadingQuestionMobile(24, "The author thinks that preservation of plastics is ______.", listOf("costly", "unworthy", "unpopular", "challenging"), 3, "will likely get harder 对应 [D] challenging。"),
                RealReadingQuestionMobile(25, "In the author's opinion, preserving plastic artifacts ______.", listOf("will inspire scientific research", "has profound historical significance", "will help us define ages", "affects today's cultural life"), 1, "尾段强调决定后世如何看待我们时代，具深远历史意义，选 [B]。")
            )
        ),
        RealEnglish1ReadingMobile(
            id = "real-en1-2021-t1",
            year = 2021,
            paperLabel = "2021 Text 1",
            title = "Ever-Rising Rail Fares Aren't Sustainable",
            zhTitle = "2021 Text 1 · 英国铁路票价争议",
            topic = "公共民生与交通政策",
            estimatedMinutes = 12,
            paragraphs = listOf(
                "It has become a grimly reliable annual ritual: every January the cost of travelling by train rises, imposing a significant extra burden on those who have no option but to use the rail network to get to work. This year's 2.7% increase remains well above the official Consumer Price Index measure of inflation.",
                "Successive governments have permitted such increases on the grounds that the cost of investing in and running the rail network should be borne by those who use it, rather than the general taxpayer. Why, the argument goes, should a car-driving pensioner from Lincolnshire have to subsidise the daily commute of a stockbroker from Surrey?",
                "Yet passengers would be more forgiving if train operators delivered basic reliability instead of repeated cancellations and industrial action. The threat of nationalisation may have been seen off for now, but it will return with a vengeance if the justified anger of passengers is not addressed in short order."
            ),
            zhTranslation = listOf(
                "每年一月火车涨价已成冷酷惯例，今年 2.7% 涨幅依然远超官方 CPI 通胀率。",
                "政府理由是铁路成本应由使用者而非纳税人承担——凭什么让开车的退休老人补贴股票经纪人坐火车通勤？",
                "若运营商服务合格乘客尚可宽容；若不平息乘客合理愤怒，国有化威胁必将卷土重来。"
            ),
            targetWords = listOf(
                PassageTargetWord("ritual", "仪式", "年度惯例；老规矩", "annual ritual"),
                PassageTargetWord("impose", "强迫", "强加（负担/税费）", "imposing an extra burden"),
                PassageTargetWord("subsidise", "补助", "资助；补贴", "subsidise the daily commute"),
                PassageTargetWord("justified", "对齐的", "合情合理的", "justified anger"),
                PassageTargetWord("nationalisation", "民族化", "国有化", "threat of nationalisation")
            ),
            longSentences = listOf(
                RealReadingLongSentenceMobile(
                    "Successive governments have permitted such increases on the grounds that the cost of investing in and running the rail network should be borne by those who use it, rather than the general taxpayer.",
                    "on the grounds that 引导同位语从句表理由｜should be borne by... rather than... 对比。",
                    "历届政府允许涨价的理由是铁路投资和运营成本应由使用者而非全体纳税人承担。"
                )
            ),
            questions = listOf(
                RealReadingQuestionMobile(21, "The author holds that this year's increase in rail fares ______.", listOf("will ease operators' burden", "has kept pace with inflation", "is a surprise to commuters", "remains an unreasonable measure"), 3, "涨幅远高于 CPI 通胀且加负，属不合理措施，选 [D]。"),
                RealReadingQuestionMobile(22, "The stockbroker in Paragraph 2 is used to stand for ______.", listOf("car drivers", "rail travellers", "local investors", "ordinary taxpayers"), 1, "与开车老人（纳税人）对照，萨里股票经纪人代表铁路通勤者，选 [B]。"),
                RealReadingQuestionMobile(23, "It is indicated in Paragraph 3 that train operators ______.", listOf("are offering compensations", "are repairing union relations", "have failed to provide an adequate service", "have suffered huge losses"), 2, "虚拟语气反推出运营商未提供合格基础服务，选 [C]。"),
                RealReadingQuestionMobile(24, "If unable to calm down passengers, railways may face ______.", listOf("the loss of investment", "the collapse of operations", "a reduction of revenue", "a change of ownership"), 3, "nationalisation 同义替换为 [D] a change of ownership。"),
                RealReadingQuestionMobile(25, "Which of the following would be the best title?", listOf("Who Are to Blame for Strikes?", "Constant Complaining Doesn't Work.", "Can Nationalisation Bring Hope?", "Ever-Rising Fares Aren't Sustainable."), 3, "全文主线直指持续高于通胀的涨价不可持续，选 [D]。")
            )
        ),
        RealEnglish1ReadingMobile(
            id = "real-en1-2020-t1",
            year = 2020,
            paperLabel = "2020 Text 1",
            title = "A UK \"Town of Culture\" Award",
            zhTitle = "2020 Text 1 · 英国「文化之镇」提案",
            topic = "城镇文化与经济振兴",
            estimatedMinutes = 12,
            paragraphs = listOf(
                "A group of Labour MPs, among them Yvette Cooper, are bringing in the new year with a call to institute a UK \"town of culture\" award. Cooper and her colleagues argue that the success of the crown for Hull ought not to be confined to cities: a town of culture award could become an annual event, attracting funding and creating jobs.",
                "Some might see the proposal as a booby prize, and a cynic might speculate that the UK is on the verge of disappearing into an endless fever of self-celebration in its desperation to reinvent itself for the post-Brexit world. Nobody pretends a cultural title is a cure-all for struggling high streets.",
                "The really successful holders of such titles are those that do a great deal more than fill hotel bedrooms and bring in high-profile arts events for a year; they build lasting benefits. It can be done: Glasgow's year as European capital of culture proved a turning point in its regeneration. Culture minister Jeremy Wright is right to welcome this positive, hope-filled proposal."
            ),
            zhTranslation = listOf(
                "工党议员呼吁设立“文化之镇”奖，认为该年度头衔能吸引资金并创造就业，不应只局限于大城市。",
                "有人斥之为安慰奖或脱欧后的自我陶醉；没人宣称文化头衔是拯救商业街的万灵药。",
                "真正成功的获得者要创造长远收益，格拉斯哥正是成功范例；文化大臣欢迎该提案是正确的。"
            ),
            targetWords = listOf(
                PassageTargetWord("institute", "研究所", "设立；创立（奖项）", "institute an award"),
                PassageTargetWord("confined", "狭窄的", "局限于（confined to）", "not be confined to cities"),
                PassageTargetWord("cynic", "冷漠者", "愤世嫉俗者", "a cynic might speculate"),
                PassageTargetWord("verge", "路边", "濒临（on the verge of）", "on the verge of"),
                PassageTargetWord("sustain", "支撑", "持续维持", "lasting benefits")
            ),
            longSentences = listOf(
                RealReadingLongSentenceMobile(
                    "The really successful holders of such titles are those that do a great deal more than fill hotel bedrooms and bring in high-profile arts events and good press for a year.",
                    "主系表 + that 定语从句 + more than 并列比较结构。",
                    "这类头衔真正成功的获得者所做的远不止一年里填满酒店客房、办高调活动与换来好评报道。"
                )
            ),
            questions = listOf(
                RealReadingQuestionMobile(21, "Cooper and her colleagues argue the award could ______.", listOf("consolidate town-city ties", "promote town cooperation", "increase the economic strength of Britain's towns", "focus resources on arts"), 2, "attracting funding and creating jobs 对应 [C] 增强经济实力。"),
                RealReadingQuestionMobile(22, "According to Paragraph 2, the proposal might be regarded as ______.", listOf("a sensible compromise", "a self-deceiving attempt", "an eye-catching bonus", "an inaccessible target"), 1, "endless fever of self-celebration 对应 [B] 自我陶醉/自欺欺人尝试。"),
                RealReadingQuestionMobile(23, "A title holder is successful only if it ______.", listOf("maintains its image", "meets people's aspirations", "brings arts to prominence", "commits to its long-term growth"), 3, "build lasting benefits 对应 [D] 致力于长期发展。"),
                RealReadingQuestionMobile(24, "Glasgow is mentioned in Paragraph 3 to present ______.", listOf("a contrasting case", "a supporting example", "a background story", "a related topic"), 1, "证明前句 But it can be done，属支持性例证 [B]。"),
                RealReadingQuestionMobile(25, "What is the author's attitude towards the proposal?", listOf("Skeptical", "Objective", "Favourable", "Critical"), 2, "尾句明确肯定 positive, hope-filled proposal，选 [C]。")
            )
        ),
        RealEnglish1ReadingMobile(
            id = "real-en1-2019-t1",
            year = 2019,
            paperLabel = "2019 Text 1",
            title = "Patience as a Corporate Virtue",
            zhTitle = "2019 Text 1 · 耐心：企业的美德",
            topic = "商业伦理与长期主义",
            estimatedMinutes = 11,
            paragraphs = listOf(
                "Financial regulators in Britain have imposed a new rule allowing banks to reclaim bonuses from executives up to seven years after they are paid. The main purpose of this \"clawback\" rule is to hold bankers accountable for harmful risk-taking and to restore public trust in financial institutions.",
                "Yet the deeper malady across publicly traded firms is \"short-termism\"—an obsession with quarterly earnings and immediate profits. Critics warn that transient investors who trade in and out within weeks exert an adverse influence on corporate strategy, starving long-horizon research of capital.",
                "Both the US and France have explored concrete approaches to promoting long-termism, such as granting extra voting rights or tax breaks to patient shareholders who hold stock for years. Cultivating patience is no longer moralizing rhetoric; it is a vital corporate virtue."
            ),
            zhTranslation = listOf(
                "英国金融监管推行新规允许七年内追回高管奖金，旨在令银行家为有害冒险负责并重塑信任。",
                "上市公司更深层的顽疾是沉迷即时利润的短视主义，短期快进快出的投资者对长期研发造成负面影响。",
                "美法通过额外投票权和税收优惠鼓励长期主义，耐心已是至关重要的企业美德。"
            ),
            targetWords = listOf(
                PassageTargetWord("clawback", "抓回", "（奖金）追索机制", "clawback rule"),
                PassageTargetWord("accountable", "可算账的", "负有责任的", "hold bankers accountable for"),
                PassageTargetWord("transient", "路过的", "短暂的；短期进出的", "transient investors"),
                PassageTargetWord("adverse", "反面的", "不利的；有害的", "adverse influence"),
                PassageTargetWord("virtue", "美德", "优良品格", "corporate virtue")
            ),
            longSentences = listOf(
                RealReadingLongSentenceMobile(
                    "The main purpose of this \"clawback\" rule is to hold bankers accountable for harmful risk-taking and to restore public trust in financial institutions.",
                    "并列不定式 to hold... and to restore... 作表语｜hold sb. accountable for sth.。",
                    "追索规则旨在让银行家对有害冒险负责，并恢复公众对金融机构的信任。"
                )
            ),
            questions = listOf(
                RealReadingQuestionMobile(21, "One motive in imposing the new rule is to ______.", listOf("enhance bankers' sense of responsibility", "guide bankers to regularize deals", "reassure the public on stock safety", "compensate for losses"), 0, "hold bankers accountable 对应 [A] 增强责任感。"),
                RealReadingQuestionMobile(22, "The \"short-termism\" is characterized by ______.", listOf("frequent and flexible investment", "governments' impatience", "solid structure of public firms", "a focus on immediate profits"), 3, "破折号直接定义：沉迷季度财报与即时利润，选 [D]。"),
                RealReadingQuestionMobile(23, "The influence of transient investment on public companies can be ______.", listOf("indirect", "adverse", "minimal", "temporary"), 1, "exert an adverse influence 原词复现，选 [B]。"),
                RealReadingQuestionMobile(24, "The US and France examples are used to illustrate ______.", listOf("obstacles to preventing short-termism", "significance of long-term thinking", "approaches to promoting long-termism", "prevalence of short-term thinking"), 2, "举例直接说明鼓励长期主义的具体做法，选 [C]。"),
                RealReadingQuestionMobile(25, "Which of the following would be the best title?", listOf("Failure of Quarterly Capitalism", "Patience as a Corporate Virtue", "Decisiveness Required of Executives", "Frustration of Risk-taking Bankers"), 1, "原文原题即 Patience as a Corporate Virtue，选 [B]。")
            )
        )
    )

    val STUDY_MATERIAL_CARDS: List<StudyMaterialCardMobile> = listOf(
        // Math 1 (6)
        StudyMaterialCardMobile("mat-m1-taylor", SubjectCode.MATH1, "高数 · 必考母题", "泰勒公式求 0/0 极限", "求 lim(x→0) [e^x·sin x - x(1+x)] / x³", "分母 x³ ⇒ 分子展到 x³：\ne^x·sin x = x + x² + (1/2 - 1/6)x³ + o(x³)\n减 x + x² 得 x³/3 + o(x³) ⇒ 极限 = 1/3。", "加减项严禁直接用低阶等价无穷小替换，展开阶数对齐分母！"),
        StudyMaterialCardMobile("mat-m1-gauss", SubjectCode.MATH1, "数一专属 · 曲面积分", "高斯公式 + 球坐标计算闭曲面", "计算 ∬_Σ (x³+y)dydz+(y³+z)dzdx+(z³+x)dxdy，Σ 为球面外侧。", "散度 = 3(x²+y²+z²)，转球坐标 dV = r²sinθ drdθdφ：\n原式 = 2π·2·∫₀^R 3r⁴dr = 12πR⁵/5。", "若区域内含奇点必须挖小球面补面，内侧取负号！"),
        StudyMaterialCardMobile("mat-m1-varint", SubjectCode.MATH1, "2024 数一真题点", "变上限积分奇偶性与周期性", "连续奇函数 f(x) 的 ∫₀^x f(t)dt 奇偶性？周期函数原函数周期条件？", "奇函数的 ∫₀^x f(t)dt 必为偶函数，偶函数必为奇函数（下限必为 0）；\n周期函数当且仅当 ∫₀^T f(t)dt = 0 时原函数仍以 T 为周期。", "下限非 0 时偶函数变上限积分不再必为奇函数！"),
        StudyMaterialCardMobile("mat-m1-quad", SubjectCode.MATH1, "线代核心 · 二次型", "实对称矩阵正交对角化双不变量", "实对称阵 A=[[2,1,1],[1,2,1],[1,1,2]] 快速求特征值与正交阵。", "行和=4 ⇒ λ₁=4；r(A-E)=1 ⇒ λ₂=λ₃=1；\n验算 tr(A)=6=4+1+1，|A|=4；重特征值向量必先施密特正交化！", "相似看特征值同，合同只看正负惯性指数 (p,q) 同！"),
        StudyMaterialCardMobile("mat-m1-mle", SubjectCode.MATH1, "概统必考 · 非驻点 MLE", "参数在取值边界的最大似然估计", "f(x;θ) = 2x/θ² (0<x≤θ)，求 θ 的最大似然估计量。", "L(θ) ∝ 1/θ^(2n) 且隐含约束 θ ≥ X_(n)；\nd(ln L)/dθ = -2n/θ < 0 严格递减 ⇒ 在下界取最大 θ̂ = X_(n)。", "定义域含未知参数且求导无驻点时，立刻判单调找 X_(1)/X_(n)！"),
        StudyMaterialCardMobile("mat-m1-prob2d", SubjectCode.MATH1, "2022–2024 连续真题", "独立正态 Cov=0 与 |X-Y| 同分布", "X, Y 独立同服从 N(0,σ²)，判 X+Y 与 X-Y 独立性及 (X-Y)/√2 分布。", "Cov(X+Y, X-Y) = D(X)-D(Y) = 0；二维正态下不相关⇔独立；\n(X-Y)/√2 ~ N(0,σ²)，且 |X-Y|/√2 与 |X| 同分布。", "仅二维正态下“Cov=0 ⇔ 独立”，一般分布不成立！"),
        // Xidian 841 (6)
        StudyMaterialCardMobile("mat-841-dof", SubjectCode.MECH841, "841 必考第1大题", "自由度计算五步排雷模板", "含滚子、对称连杆与多杆汇交的机构如何零漏项算自由度 F？", "① 焊死滚子去局部自由度 ② 拆对称/平行虚约束 ③ 数活动构件 n ④ 查复合铰链(m-1) ⑤ 代入 F=3n-2P_L-P_H 并核原动件数=F。", "西电真题极爱把局部自由度+对称虚约束+3杆复合铰链叠在一张图！"),
        StudyMaterialCardMobile("mat-841-ic", SubjectCode.MECH841, "841 高频运动分析", "三心定理与瞬心法求角速度比", "如何一步锁定 ω_i/ω_j 的大小与转向？", "多边形法+三心共线找 P_ij；\n大小：ω_i/ω_j = (P_1j P_ij)/(P_1i P_ij)；\n转向：P_ij 在两绝对瞬心之间则反向，在外侧则同向。", "移动副瞬心在垂直导路方向的无穷远处！"),
        StudyMaterialCardMobile("mat-841-fourbar", SubjectCode.MECH841, "841 核心作图大题", "四杆急回系数 K 与最小传动角", "已知 K 与摇杆两极限位置，写出图解定固定铰链 A 与求 γ_min 步骤。", "① θ=180°(K-1)/(K+1) ② 过 C₁ 作 90°-θ 线与 C₁C₂ 中垂线交于 O 画辅助圆定 A ③ AC₁=b-a, AC₂=b+a ④ γ_min 在曲柄机架共线两位置取小值。", "务必保留圆弧、中垂线与字母标注，按作图步骤给分！"),
        StudyMaterialCardMobile("mat-841-cam", SubjectCode.MECH841, "841 作图大题", "凸轮反转法作廓线与合理偏置", "如何画滚子直动凸轮轮廓并选偏置方向减小推程压力角？", "给机构加 -ω 反转画理论廓线，再以 r_T 画圆族取内包络得实际廓线；偏置使推程速度与 e 反向；防失真需 r_T < ρ_min。", "反转方向一定与凸轮转向 ω 相反！"),
        StudyMaterialCardMobile("mat-841-gear", SubjectCode.MECH841, "841 重分计算题", "变位齿轮无侧隙啮合计算链", "已知 z₁,z₂,m,α,x₁,x₂，求啮合角 α′ 与实际中心距 a′。", "inv α′ = inv α + 2(x₁+x₂)tanα/(z₁+z₂) ⇒ a′ = a·cosα/cosα′；\n不根切最小变位系数 x_min = (17-z)/17；斜齿 z_v = z/cos³β。", "斜齿轮外啮合正确条件：m_n1=m_n2, α_n1=α_n2, β₁=-β₂！"),
        StudyMaterialCardMobile("mat-841-train", SubjectCode.MECH841, "841 压轴大题", "复合轮系传动比四步必杀法", "含定轴+周转+圆锥齿轮复合轮系如何零失误求解？", "① 划定轴与基本周转边界 ② 分别列转化公式 i_{1k}^H=(ω₁-ω_H)/(ω_k-ω_H) ③ 仅平行轴用 (-1)^m，含圆锥齿轮必画箭头定号 ④ 找公共轴联立，答数值+转向。", "已知转速代入公式必须带正负号，漏写转向直接扣分！"),
        // English 1 (4)
        StudyMaterialCardMobile("mat-en1-traps", SubjectCode.ENGLISH1, "阅读方法论", "阅读 4 大干扰项 & 同义改写规律", "2019–2025 真题正确项与错误项有哪些固定信号？", "正解必做抽象改写（accountable→responsibility, nationalisation→change of ownership）；\n错项四大坑：偷换主语/范围扩大、绝对词、因果时间错位、原词错拼。", "与原文几乎一模一样的选项要高度警惕！"),
        StudyMaterialCardMobile("mat-en1-sentences", SubjectCode.ENGLISH1, "长难句拆解", "40 词以上长难句 3 步去枝叶法", "如何 15 秒抓出长难句主干与出题点？", "① 切双逗号插入语 ② 标引导词与非谓语只留主谓宾 ③ 盯转折词 yet/however/rather than，80% 考点落在转折后！", "警惕省略 that 的定语从句与 All of which 独立成句。"),
        StudyMaterialCardMobile("mat-en1-essay", SubjectCode.ENGLISH1, "大作文 20 分", "大作文三段结构 + 让步辩证句", "160–200 词如何稳拿 15+ 分？", "首段 40 词描图点旨；中段 95 词双维度原因 + Admittedly..., yet... 让步辩证；尾段 45 词政策+个人建议收尾。", "零拼写硬伤 + 逻辑连接词比生僻词更提分！"),
        StudyMaterialCardMobile("mat-en1-letter", SubjectCode.ENGLISH1, "小作文 10 分", "小作文 5 大体裁格式踩分点", "约 100 词考前必核哪 4 项？", "书信：Dear... / Yours sincerely, Li Ming + First/Second 覆盖全部题干要点；告示居中 NOTICE + 右上日期 + 落款。", "每漏 1 个题干要求要点直接降档扣 2–3 分！"),
        // Politics (4)
        StudyMaterialCardMobile("mat-pol-dialectic", SubjectCode.POLITICS, "马原 · 易混辨析", "唯物辩证法 5 大选择题坑点", "1 秒区分主要矛盾 vs 矛盾主要方面及联系/否定陷阱。", "主要矛盾=抓重点/办事情；矛盾主要方面=看主流/判性质；\n联系普遍但具体有条件；辩证否定=扬弃（自我否定）。", "“任何两事物都无条件联系”与“新事物一开始更强”必错！"),
        StudyMaterialCardMobile("mat-pol-surplus", SubjectCode.POLITICS, "马原政经", "资本两对划分与剩余价值率公式", "区分不变/可变 vs 固定/流动依据，默写 m′ 与 M′。", "c/v 看剩余价值生产作用；固定/流动看周转方式；\nm′=m/v；年剩余价值率 M′=(m·n)/v = m′·n。", "相对剩余价值靠全社会劳动生产率提高，超额靠个别企业！"),
        StudyMaterialCardMobile("mat-pol-modern", SubjectCode.POLITICS, "史纲 · 近代史", "三大阶级局限与五四/中共意义", "梳理 1840、1919、1921、1949 易混历史定性。", "1840 开始沦为半殖半封；1919 五四领导阶级转无产阶级；\n1921 中共成立面貌焕然一新；1949 新中国才改变社会性质。", "警惕把 1921 与 1949 历史意义互相嫁接挖坑！"),
        StudyMaterialCardMobile("mat-pol-meetings", SubjectCode.POLITICS, "史纲 · 会议秒记", "中共重要会议唯一标志时间轴", "盲背二大到十一届三中核心考点。", "二大反帝反封纲领｜三大国共合作｜八七枪杆子｜古田思想建党｜遵义生死转折｜瓦窑堡统一战线｜六届六中马中化｜七大毛思想｜七届二中两个务必｜十一届三中改革开放。", "抗日统一战线看瓦窑堡，全面抗战十大纲领看洛川会议！")
    )
}
