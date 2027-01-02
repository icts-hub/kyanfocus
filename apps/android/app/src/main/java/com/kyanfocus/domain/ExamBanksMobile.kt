package com.kyanfocus.domain

data class MobileFlashCard(
    val id: String,
    val subject: SubjectCode,
    val badge: String,
    val title: String,
    val prompt: String,
    val answer: String,
    val note: String
)

data class MobilePitfall841(
    val chapter: String,
    val checks: List<String>
)

data class MobilePacerSegment(
    val label: String,
    val minutes: Int
)

data class MobilePacerPreset(
    val id: String,
    val subject: SubjectCode,
    val shortTitle: String,
    val totalMinutes: Int,
    val segments: List<MobilePacerSegment>
)

/**
 * Offline Verified 2028 Kaoyan High-Yield Banks (mirrors packages/scheduler-core/src/examBanks.mjs):
 * - 20 real Kaoyan English-1 past-paper tricky words (熟词僻义)
 * - 8 Xidian 841 Mechanical Principles 3-second pitfall checklists
 * - Core Math 1 / 841 active-recall cards for Quiz Pre-Gate & Flyme Small Window HUD
 * - 180-min Exam Pacer presets
 */
object ExamBanksMobile {

    val ERROR_CAUSES = listOf("思路断层", "审题漏条件", "计算手滑", "公式记混")

    val ENGLISH1_TRICKY_CARDS: List<MobileFlashCard> = listOf(
        MobileFlashCard("ev-address", SubjectCode.ENGLISH1, "熟词僻义", "address（常见：地址）", "The new policy aims to address the structural imbalance.", "处理；着手解决", "address + problem/issue 固定译为解决/应对"),
        MobileFlashCard("ev-appeal", SubjectCode.ENGLISH1, "熟词僻义", "appeal（常见：呼吁）", "The proposal lost its appeal once hidden costs surfaced.", "吸引力；上诉；诉诸", "appeal to 可译为吸引或诉诸权威"),
        MobileFlashCard("ev-blanket", SubjectCode.ENGLISH1, "熟词僻义", "blanket（常见：毯子）", "Regulators warned against imposing a blanket ban.", "总括的；一刀切的", "blanket ban 常对应作者批判的一刀切做法"),
        MobileFlashCard("ev-conduct", SubjectCode.ENGLISH1, "熟词僻义", "conduct（常见：指挥）", "Ethical conduct in trials requires transparent reporting.", "行为举止；组织实施", "code of conduct 行为准则"),
        MobileFlashCard("ev-crop", SubjectCode.ENGLISH1, "熟词僻义", "crop（常见：庄稼）", "Unexpected bottlenecks tend to crop up during scaling.", "突然冒出（crop up）", "crop up = arise unexpectedly"),
        MobileFlashCard("ev-current", SubjectCode.ENGLISH1, "熟词僻义", "current（常见：当前的）", "A strong current of skepticism runs through the report.", "思潮；趋势；暗流", "a current of + 抽象名词 = ……的思潮"),
        MobileFlashCard("ev-design", SubjectCode.ENGLISH1, "熟词僻义", "design（常见：设计）", "The delay was not an oversight; it occurred by design.", "故意（by design）；企图", "by design 与 by accident 反义对照"),
        MobileFlashCard("ev-drive", SubjectCode.ENGLISH1, "熟词僻义", "drive（常见：开车）", "A nationwide drive to cut energy waste reshaped standards.", "专项运动；驱使；动力", "常考名词：攻坚运动 / 内驱力"),
        MobileFlashCard("ev-faculty", SubjectCode.ENGLISH1, "熟词僻义", "faculty（常见：院系）", "Sleep loss impairs the critical faculty for complex proofs.", "才能；认知机能", "心理学/脑科学阅读指认知能力"),
        MobileFlashCard("ev-fuel", SubjectCode.ENGLISH1, "熟词僻义", "fuel（常见：燃料）", "Speculative headlines continue to fuel public anxiety.", "加剧；刺激；助长", "fuel + debate/anxiety = 推高/加剧"),
        MobileFlashCard("ev-invest", SubjectCode.ENGLISH1, "熟词僻义", "invest（常见：投资）", "The constitution invests the court with final authority.", "赋予（权力/意义）", "invest A with B = 赋予 A 以 B"),
        MobileFlashCard("ev-mean", SubjectCode.ENGLISH1, "熟词僻义", "mean（常见：意思）", "The sample mean diverges sharply from the median.", "平均值；简陋的；卑鄙的", "by no means = 绝不"),
        MobileFlashCard("ev-novel", SubjectCode.ENGLISH1, "熟词僻义", "novel（常见：小说）", "Engineers proposed a novel mechanism for cam vibration.", "新奇的；前所未有的", "作形容词一律译为新颖/创新"),
        MobileFlashCard("ev-plastic", SubjectCode.ENGLISH1, "熟词僻义", "plastic（常见：塑料）", "Early childhood neural circuits remain remarkably plastic.", "可塑的；易受影响的", "plastic = malleable / adaptable"),
        MobileFlashCard("ev-policy", SubjectCode.ENGLISH1, "熟词僻义", "policy（常见：政策）", "Homeowners failed to read the fine print of their policy.", "保险单；处事原则", "与 insurance/claim 同现必译保单"),
        MobileFlashCard("ev-practice", SubjectCode.ENGLISH1, "熟词僻义", "practice（常见：练习）", "Long-standing industry practices rarely yield voluntarily.", "惯例；行业做法；执业", "复数 practices 几乎均指行业惯常做法"),
        MobileFlashCard("ev-reserve", SubjectCode.ENGLISH1, "熟词僻义", "reserve（常见：预订）", "Critics welcomed the draft with noticeable reserve.", "矜持克制；保留意见", "with reserve 有所保留"),
        MobileFlashCard("ev-succeed", SubjectCode.ENGLISH1, "熟词僻义", "succeed（常见：成功）", "A younger coalition is poised to succeed the leadership.", "接替；继……之后", "succeed + 职务 = 接任"),
        MobileFlashCard("ev-table", SubjectCode.ENGLISH1, "熟词僻义", "table（常见：桌子）", "Lawmakers voted to table the amendment until autumn.", "搁置议案（美）；提交讨论（英）", "注意上下文区分美式搁置与英式提交"),
        MobileFlashCard("ev-yield", SubjectCode.ENGLISH1, "熟词僻义", "yield（常见：产量）", "Longitudinal data finally yielded a clear correlation.", "产生结果；屈服让步（yield to）", "yield insights 得出结论；yield to 让步")
    )

    val CORE_FORMULA_CARDS: List<MobileFlashCard> = listOf(
        MobileFlashCard("mf-841-dof", SubjectCode.MECH841, "841 必考", "平面机构自由度公式", "默写自由度公式与三类必须剔除的特殊约束。", "F = 3n - 2P_L - P_H - F_局部 + F_虚约束", "复合铰链(m-1)、滚子局部自由度、对称平行四边形虚约束"),
        MobileFlashCard("mf-841-ic", SubjectCode.MECH841, "841 必考", "速度瞬心与三心定理", "N 个构件共有几个瞬心？移动副瞬心在哪？", "K = N(N-1)/2；移动副瞬心在垂直导路方向的无穷远处", "三心共线；瞬心位于两固定铰链同侧则同向，异侧则反向"),
        MobileFlashCard("mf-841-selflock", SubjectCode.MECH841, "841 必考", "效率与自锁判据", "说出两种自锁判据及摩擦圆半径公式。", "η ≤ 0 或驱动力落入摩擦锥/摩擦圆内；ρ = f_v · r", "移动副反力偏斜于法线且阻碍相对运动"),
        MobileFlashCard("mf-841-link", SubjectCode.MECH841, "841 必考", "急回系数 K 与最小传动角", "写出 K 与极位夹角 θ 关系及 γ_min 出现位置。", "K = (180°+θ)/(180°-θ)；γ_min 在曲柄与机架共线两位置之一", "θ > 0 才有急回；最小角大于 90° 时取补角"),
        MobileFlashCard("mf-841-gear", SubjectCode.MECH841, "841 核心", "标准直齿齿轮与根切", "写出基圆直径、不根切最少齿数及正确啮合条件。", "d_b = mz cosα，z_min = 17；m1=m2 且 α1=α2", "中心距可分性：a cosα = a′ cosα′；斜齿 z_v = z / cos³β"),
        MobileFlashCard("mf-841-train", SubjectCode.MECH841, "841 大题", "周转轮系转化机构传动比", "何时能用 (-1)^m？含圆锥齿轮怎么办？", "i_{1k}^H = (ω_1-ω_H)/(ω_k-ω_H) = (-1)^m (从动积/主动积)", "仅平行轴平面齿轮可用 (-1)^m；圆锥齿轮必用画箭头法"),
        MobileFlashCard("mf-m1-taylor", SubjectCode.MATH1, "数一高频", "常用麦克劳林展开至 x³", "默写 sin x、tan x、ln(1+x) 展开至 x³。", "sin x = x - x³/6；tan x = x + x³/3；ln(1+x) = x - x²/2 + x³/3", "加减求极限遵循上下同阶展开"),
        MobileFlashCard("mf-m1-green", SubjectCode.MATH1, "数一专属", "格林公式与高斯公式奇点处理", "区域内含奇点（如原点）如何处理？", "挖小闭圆/小球面补线补面，注意内边界反向（外正内负）", "∮ Pdx+Qdy = ∬(∂Q/∂x - ∂P/∂y)dxdy"),
        MobileFlashCard("mf-m1-eigen", SubjectCode.MATH1, "线代核心", "实对称矩阵相似与合同", "相似与合同充要条件区别是什么？", "实对称矩阵相似看特征值相同；合同看正负惯性指数 (p,q) 相同", "重特征值须施密特正交化并单位化")
    )

    val PITFALLS_841: List<MobilePitfall841> = listOf(
        MobilePitfall841("Ch2 自由度", listOf("复合铰链计 m-1 个低副", "剔除滚子局部自由度与对称虚约束", "原动件数需等于自由度 F")),
        MobilePitfall841("Ch3 瞬心与图解", listOf("移动副瞬心垂直导路无穷远", "重合点有相对移动必查哥氏加速度 2ω×v_r", "矢量图必标比例尺 μ_l / μ_v / μ_a")),
        MobilePitfall841("Ch8-9 连杆与凸轮", listOf("γ_min 在曲柄机架共线处取小值", "反转法绕凸轮轴以 -ω 反转", "偏置使推程速度与 e 反向以减小 α")),
        MobilePitfall841("Ch10-11 齿轮与轮系", listOf("不根切 z_min=17，x_min=(17-z)/17", "先划分定轴与基本周转轮系边界", "圆锥齿轮严禁套 (-1)^m，必画箭头定号"))
    )

    val PACER_PRESETS: List<MobilePacerPreset> = listOf(
        MobilePacerPreset(
            id = "math1-180",
            subject = SubjectCode.MATH1,
            shortTitle = "数一 180m",
            totalMinutes = 180,
            segments = listOf(
                MobilePacerSegment("选择 10 题", 38),
                MobilePacerSegment("填空 6 题", 20),
                MobilePacerSegment("解答 6 题", 97),
                MobilePacerSegment("复核补救", 25)
            )
        ),
        MobilePacerPreset(
            id = "mech841-180",
            subject = SubjectCode.MECH841,
            shortTitle = "841 180m",
            totalMinutes = 180,
            segments = listOf(
                MobilePacerSegment("是非选择", 20),
                MobilePacerSegment("自由度/瞬心", 35),
                MobilePacerSegment("连杆/凸轮作图", 50),
                MobilePacerSegment("齿轮/轮系大题", 60),
                MobilePacerSegment("作图复核", 15)
            )
        ),
        MobilePacerPreset(
            id = "eng-essay-30",
            subject = SubjectCode.ENGLISH1,
            shortTitle = "大作文 30m",
            totalMinutes = 30,
            segments = listOf(
                MobilePacerSegment("审题列纲", 4),
                MobilePacerSegment("盲写 180 词", 22),
                MobilePacerSegment("语法复查", 4)
            )
        )
    )

    fun buildQuizDeck(dueMistakes: List<MistakeCard>): List<MobileFlashCard> {
        val fromMistakes = dueMistakes.take(2).map { m ->
            MobileFlashCard(
                id = m.id,
                subject = m.subject,
                badge = "到期错题",
                title = "${m.bookRef} ${if (m.pageNo.isNotBlank()) "P${m.pageNo}" else ""}".trim(),
                prompt = "合上解析，先在脑中复述此题第一步切入点与避坑条件。",
                answer = m.coreInsight,
                note = "下次复查 ${m.nextReviewDate}"
            )
        }
        val rotated = (ENGLISH1_TRICKY_CARDS + CORE_FORMULA_CARDS).shuffled()
        return (fromMistakes + rotated).distinctBy { it.id }
    }
}
