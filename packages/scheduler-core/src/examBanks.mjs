/**
 * Verified 2028 Kaoyan Exam-Efficiency Knowledge Banks & Pure Scoring Engines
 * Target: Xidian University School of Mechano-Electronic Engineering
 *   - 数学一 (150 pts / 180 min)
 *   - 841 机械原理 (Sun Huan 7th/8th/9th ed., 150 pts / 180 min)
 *   - 英语一 (100 pts / 180 min)
 */

export const ERROR_CAUSE_OPTIONS = Object.freeze([
  '思路断层',
  '审题漏条件',
  '计算手滑',
  '公式记混'
]);

/**
 * 20 verified real Kaoyan English-1 past-paper tricky words (熟词僻义).
 */
export const ENGLISH1_TRICKY_VOCAB = Object.freeze([
  {
    id: 'ev-address',
    word: 'address',
    familiarMeaning: '地址；演讲',
    examMeaning: '处理；着手解决；向……讲话',
    example: 'The new policy aims to address the structural imbalance in labor markets.',
    logicTip: '阅读中出现 address + problem/issue/concern 几乎固定译为“解决/应对”。'
  },
  {
    id: 'ev-appeal',
    word: 'appeal',
    familiarMeaning: '呼吁',
    examMeaning: '吸引力；上诉；诉诸',
    example: 'The proposal lost its appeal once the hidden compliance costs surfaced.',
    logicTip: 'appeal to 可译为“吸引”或“诉诸（权威/情感）”。'
  },
  {
    id: 'ev-blanket',
    word: 'blanket',
    familiarMeaning: '毯子',
    examMeaning: '总括的；一刀切的；全面覆盖的',
    example: 'Regulators warned against imposing a blanket ban on emerging tools.',
    logicTip: '真题高频搭配 blanket ban / blanket rule，常对应作者批判的“一刀切”做法。'
  },
  {
    id: 'ev-conduct',
    word: 'conduct',
    familiarMeaning: '指挥；传导',
    examMeaning: '组织实施；行为举止（n.）',
    example: 'Ethical conduct in clinical trials requires transparent reporting.',
    logicTip: '名词常考“行为准则（code of conduct）”，动词常接 survey / experiment。'
  },
  {
    id: 'ev-crop',
    word: 'crop',
    familiarMeaning: '庄稼；农作物',
    examMeaning: '突然冒出（crop up）；裁剪',
    example: 'Unexpected bottlenecks tend to crop up during late-stage scaling.',
    logicTip: '动词短语 crop up = arise unexpectedly，阅读细节题常做同义替换。'
  },
  {
    id: 'ev-current',
    word: 'current',
    familiarMeaning: '当前的',
    examMeaning: '思潮；趋势；水流；电流（n.）',
    example: 'A strong current of skepticism runs through the committee report.',
    logicTip: '作名词搭配 of + 抽象名词时译为“……的思潮/暗流”。'
  },
  {
    id: 'ev-design',
    word: 'design',
    familiarMeaning: '设计',
    examMeaning: '企图；刻意安排；故意（by design）',
    example: 'The delay was not an oversight; it occurred by design.',
    logicTip: 'by design = intentionally，与 by accident 构成高频反义对照。'
  },
  {
    id: 'ev-drive',
    word: 'drive',
    familiarMeaning: '开车',
    examMeaning: '驱使；动力；专项运动（n.）',
    example: 'A nationwide drive to cut energy waste reshaped factory standards.',
    logicTip: '作名词常译为“运动/攻坚行动”或“内驱力”。'
  },
  {
    id: 'ev-faculty',
    word: 'faculty',
    familiarMeaning: '院系；全体教员',
    examMeaning: '天赋才能；官能/机能',
    example: 'Chronic sleep loss impairs the critical faculty required for complex proofs.',
    logicTip: '在心理学/神经科学题材阅读中几乎一律指“认知能力/感官机能”。'
  },
  {
    id: 'ev-fuel',
    word: 'fuel',
    familiarMeaning: '燃料',
    examMeaning: '加剧；刺激；助长（v.）',
    example: 'Speculative headlines continue to fuel public anxiety.',
    logicTip: '作动词接 debate / growth / anxiety 时译为“推高/加剧”。'
  },
  {
    id: 'ev-invest',
    word: 'invest',
    familiarMeaning: '投资',
    examMeaning: '赋予（权力/意义）；投入（精力）',
    example: 'The constitution invests the court with final interpretive authority.',
    logicTip: 'invest A with B = 赋予 A 以 B（权利/权威/象征意义）。'
  },
  {
    id: 'ev-mean',
    word: 'mean',
    familiarMeaning: '意思是；吝啬的',
    examMeaning: '平均的（n. 平均值）；简陋的；卑鄙的',
    example: 'The sample mean diverges sharply from the median income.',
    logicTip: '社科与经济阅读中 mean 常考“均值”，by no means = 绝不。'
  },
  {
    id: 'ev-novel',
    word: 'novel',
    familiarMeaning: '长篇小说',
    examMeaning: '新奇的；前所未有的（adj.）',
    example: 'Engineers proposed a novel mechanism to suppress cam vibration.',
    logicTip: '作形容词出现在名词前一律译为“新颖的/创新的”。'
  },
  {
    id: 'ev-plastic',
    word: 'plastic',
    familiarMeaning: '塑料',
    examMeaning: '可塑的；易受影响的；柔性的',
    example: 'Early childhood neural circuits remain remarkably plastic.',
    logicTip: '脑科学/教育类真题常考 plastic = malleable / adaptable。'
  },
  {
    id: 'ev-policy',
    word: 'policy',
    familiarMeaning: '政策',
    examMeaning: '保险单；处事原则',
    example: 'Most homeowners failed to read the fine print of their insurance policy.',
    logicTip: '与 insurance / premium / claim 同现时必译“保单”。'
  },
  {
    id: 'ev-practice',
    word: 'practice',
    familiarMeaning: '练习',
    examMeaning: '惯例；行业做法；执业（律师/医生）',
    example: 'Long-standing industry practices rarely yield to voluntary guidelines.',
    logicTip: '真题阅读中复数 practices 几乎全部指“惯常做法/行业操作”。'
  },
  {
    id: 'ev-reserve',
    word: 'reserve',
    familiarMeaning: '预订；储备',
    examMeaning: '矜持克制；保留意见；自然保护区',
    example: 'Critics welcomed the draft with noticeable reserve.',
    logicTip: 'with reserve / without reserve 分别表示“有所保留 / 毫无保留”。'
  },
  {
    id: 'ev-succeed',
    word: 'succeed',
    familiarMeaning: '成功',
    examMeaning: '接替；继……之后（succeed to）',
    example: 'A younger coalition is poised to succeed the veteran leadership.',
    logicTip: '及物动词 succeed + 人/职务，或 succeed to + 职位，均指“接任/继承”。'
  },
  {
    id: 'ev-table',
    word: 'table',
    familiarMeaning: '桌子；表格',
    examMeaning: '搁置（美式议案）；正式提交讨论（英式）',
    example: 'Lawmakers voted to table the controversial amendment until autumn.',
    logicTip: '美式新闻阅读中 table a bill = 搁置议案；注意上下文语境区分英美用法。'
  },
  {
    id: 'ev-yield',
    word: 'yield',
    familiarMeaning: '产量',
    examMeaning: '屈服让步（yield to）；产生（结果/收益）',
    example: 'Longitudinal data finally yielded a clear correlation.',
    logicTip: 'yield + results/insights = 得出结果；yield to = 让步/屈服于。'
  }
]);

export const ENGLISH1_LOGIC_SIGNALS = Object.freeze([
  {
    category: '转折对比（阅读核心出题点）',
    signals: ['However', 'Yet', 'By contrast', 'While', 'Whereas', 'Actually', 'Paradoxically']
  },
  {
    category: '因果链条（细节题定位）',
    signals: ['Due to', 'Therefore', 'Hence', 'Trigger', 'Stem from', 'Give rise to']
  },
  {
    category: '递进强调（态度题依据）',
    signals: ['Moreover', 'Furthermore', 'Indeed', 'Notably', 'Above all']
  },
  {
    category: '让步辩证（大作文高分句型）',
    signals: ['Admittedly', 'Granted that', 'Notwithstanding', 'While it is true that']
  }
]);

/**
 * Xidian 841 Mechanical Principles (Sun Huan 7th/8th/9th ed.) 3-second pitfall checklists.
 */
export const XIDIAN_841_CHECKLISTS = Object.freeze([
  {
    id: 'chk-841-ch2',
    chapter: '第2章 · 机构结构分析与自由度',
    weightPct: 8,
    examMinutes: 12,
    keywords: ['自由度', '复合铰链', '局部自由度', '虚约束', '高副低代', '杆组', '第2章'],
    checks: [
      '数活动构件 n：机架不计入，焊接固连算同一构件',
      '查复合铰链：m 个构件汇交于同一转动副，计 m - 1 个低副',
      '剔局部自由度：滚子绕销轴自转扣 1 个自由度，或先将滚子与推杆焊死',
      '排虚约束：对称平行四边形、共线导路、两处同轴转动副只留有效约束',
      '核运动确定性：F > 0 且原动件数 = F，拆杆组须从远离原动件端开始'
    ]
  },
  {
    id: 'chk-841-ch3',
    chapter: '第3章 · 平面机构运动分析',
    weightPct: 14,
    examMinutes: 25,
    keywords: ['瞬心', '三心定理', '速度', '加速度', '矢量', '图解', '哥氏', '第3章'],
    checks: [
      '瞬心总数 K = N(N-1)/2，移动副瞬心在垂直导路方向的无穷远处',
      '求绝对速度用 P_{1i}，求相对角速度比注意瞬心位于两固定铰链同侧(同向)还是异侧(反向)',
      '矢量图解法必写比例尺 μ_l、μ_v、μ_a，角加速度标清顺/逆时针',
      '存在相对移动的重合点必查哥氏加速度 a_k = 2ω × v_r：将 v_r 沿 ω 转向转 90°'
    ]
  },
  {
    id: 'chk-841-ch4',
    chapter: '第4章 · 力分析、效率与自锁',
    weightPct: 8,
    examMinutes: 18,
    keywords: ['力分析', '自锁', '摩擦角', '摩擦圆', '效率', '第4章'],
    checks: [
      '移动副总反力 R 偏斜于法线一侧，与相对速度 v_{21} 夹角为 90° + φ（阻碍运动）',
      '转动副总反力切于摩擦圆 ρ = f_v·r，且对轴心力矩与相对角速度 ω_{21} 反向',
      '二力杆反力必沿两摩擦圆公切线，先判定杆受拉还是受压',
      '自锁判据：η ≤ 0 或驱动力作用线落入摩擦锥/摩擦圆内部'
    ]
  },
  {
    id: 'chk-841-ch6',
    chapter: '第6章 · 机械运转与飞轮调节',
    weightPct: 6,
    examMinutes: 12,
    keywords: ['飞轮', '平衡', '速度波动', '盈亏功', '等效', '转动惯量', '第5章', '第6章'],
    checks: [
      '等效转动惯量 J_e 按动能等效，等效力矩 M_e 按瞬时功率等效',
      '能量指示图找最高峰与最低谷差值即为最大盈亏功 ΔW_max（切勿只看单段面积）',
      '飞轮公式 J_F = ΔW_max / (ω_m² · δ) - J_m，高速轴装飞轮转动惯量按 i² 缩小',
      '转子平衡：b/D < 0.2 做静平衡（单面），b/D ≥ 0.2 必做动平衡（双基面）'
    ]
  },
  {
    id: 'chk-841-ch8',
    chapter: '第8章 · 平面连杆机构及其设计',
    weightPct: 18,
    examMinutes: 28,
    keywords: ['连杆', '四杆', '曲柄', '急回', '行程速比', '极位夹角', '传动角', '死点', '第8章'],
    checks: [
      '曲柄存在条件：最短杆 + 最长杆 ≤ 其余两杆之和，且最短杆为连架杆或机架',
      '急回系数 K = (180° + θ)/(180° - θ)，反求 θ = 180°(K-1)/(K+1)，θ > 0 才有急回',
      '最小传动角 γ_min 必在曲柄与机架共线的两个拉直/重叠位置中取小值（角大于 90° 取补角）',
      '图解法设计按 K 求 θ → 作等腰三角形定圆心 → 结合辅助条件定固定铰链 A'
    ]
  },
  {
    id: 'chk-841-ch9',
    chapter: '第9章 · 凸轮机构及其设计',
    weightPct: 14,
    examMinutes: 22,
    keywords: ['凸轮', '压力角', '基圆', '反转法', '冲击', '偏置', '失真', '第9章'],
    checks: [
      '冲击特性：等速刚性冲击、等加等减/余弦柔性冲击、正弦无冲击',
      '反转法作轮廓：整个机构绕凸轮轴以 -ω 反转，尖底/滚子中心先连理论轮廓再包络实际轮廓',
      '偏置方向选使推程速度矢量与偏距 e 反向（减小推程压力角）',
      '防失真条件：滚子半径 r_T < 理论廓线最小外凸曲率半径 ρ_min'
    ]
  },
  {
    id: 'chk-841-ch10',
    chapter: '第10章 · 齿轮机构及其设计',
    weightPct: 18,
    examMinutes: 28,
    keywords: ['齿轮', '渐开线', '根切', '变位', '啮合', '斜齿轮', '蜗杆', '锥齿轮', '第10章'],
    checks: [
      '正确啮合：直齿轮 m1=m2, α1=α2；斜齿轮 m_n1=m_n2, α_n1=α_n2, β1=-β2(外啮合)',
      '中心距可分性：r_b = r cosα 不变，节圆半径 r′ 满足 a cosα = a′ cosα′',
      '不根切最少齿数 z_min = 17，变位系数 x_min = (17 - z)/17',
      '当量齿数：斜齿轮 z_v = z / cos³β，圆锥齿轮 z_v = z / cosδ，蜗杆传动比 i = z2 / z1 ≠ d2/d1'
    ]
  },
  {
    id: 'chk-841-ch11',
    chapter: '第11章 · 齿轮系及其设计（必考大题）',
    weightPct: 14,
    examMinutes: 25,
    keywords: ['轮系', '周转', '行星', '差动', '复合轮系', '传动比', '转化机构', '第11章'],
    checks: [
      '先划界：拆出所有定轴轮系与基本周转轮系，标明各轮转向关系',
      '转化机构仅对同一轴线/平行轴平面齿轮可用 (-1)^m（m 为外啮合对数）',
      '含圆锥齿轮或空间轮系严禁套 (-1)^m，必须用画箭头法逐级标定正负号',
      '代入已知 ω 必须带正负号，最终答出数值 + 转向（同向/反向）'
    ]
  }
]);

/**
 * Authentic 180-min Exam-Room Pacer Presets (Math 1, Xidian 841, English 1 Writing).
 */
export const EXAM_PACER_PRESETS = Object.freeze([
  {
    id: 'math1-180',
    subject: 'math1',
    title: '数学一 · 180 分钟全真配速（150 分）',
    shortTitle: '数一 180m 模考',
    totalMinutes: 180,
    totalScore: 150,
    segments: [
      { id: 'm1-mcq', label: '选择题 10 题（50 分）', minutes: 38, tip: '单题超 4 分钟立刻标记跳过，保总分' },
      { id: 'm1-fill', label: '填空题 6 题（30 分）', minutes: 20, tip: '结果化简核对符号与常数项' },
      { id: 'm1-essay', label: '解答题 6 题（70 分）', minutes: 97, tip: '每题 ~16 分钟，卡壳先写公式拿步骤分' },
      { id: 'm1-check', label: '复核与补救攻坚', minutes: 25, tip: '回攻标记选填，复查线代/概统计算' }
    ]
  },
  {
    id: 'mech841-180',
    subject: 'mech841',
    title: '西电 841 机械原理 · 180 分钟配速（150 分）',
    shortTitle: '841 180m 模考',
    totalMinutes: 180,
    totalScore: 150,
    segments: [
      { id: 'm841-obj', label: '概念与是非/选择题', minutes: 20, tip: '快准拿基础分，不纠结偏题' },
      { id: 'm841-kin', label: '自由度、瞬心与力分析', minutes: 35, tip: '先划复合铰链/虚约束，标清比例尺' },
      { id: 'm841-draw', label: '连杆与凸轮图解设计', minutes: 50, tip: '备铅笔圆规直尺量角器，保留作图辅助线' },
      { id: 'm841-gear', label: '齿轮几何与复合轮系大题', minutes: 60, tip: '先分定轴/周转边界，圆锥齿轮画箭头定号' },
      { id: 'm841-check', label: '作图线型与正负号复核', minutes: 15, tip: '核对全部转向文字说明与量纲单位' }
    ]
  },
  {
    id: 'english1-essay-30',
    subject: 'english1',
    title: '英语一大作文 · 30 分钟盲写（20 分）',
    shortTitle: '英一大作文 30m',
    totalMinutes: 30,
    totalScore: 20,
    segments: [
      { id: 'e1-b-plan', label: '审图/审表与列三段提纲', minutes: 4, tip: '定主旨词 + 2 个分论点 + 1 句让步句' },
      { id: 'e1-b-write', label: '正文盲写（160–200 词）', minutes: 22, tip: '描述精炼，第二段因果/让步展开，第三段措施' },
      { id: 'e1-b-check', label: '语法时态与拼写复查', minutes: 4, tip: '查主谓一致、非谓语与高级替换词拼写' }
    ]
  },
  {
    id: 'english1-letter-15',
    subject: 'english1',
    title: '英语一小作文 · 15 分钟盲写（10 分）',
    shortTitle: '英一小作文 15m',
    totalMinutes: 15,
    totalScore: 10,
    segments: [
      { id: 'e1-a-plan', label: '定体裁格式与要点', minutes: 2, tip: '确认信函/告示/纪要格式与收件人称谓' },
      { id: 'e1-a-write', label: '正文盲写（~100 词）', minutes: 11, tip: '覆盖全部题干要点，语气得体简洁' },
      { id: 'e1-a-check', label: '格式落款与拼写检查', minutes: 2, tip: '核对 Dear.../Yours sincerely, Li Ming' }
    ]
  }
]);

/**
 * Full Math 1 (高数/线代/概统 12 modules) + Xidian 841 (8 chapters) Heatmap Taxonomy.
 */
export const SYLLABUS_HEATMAP_TOPICS = Object.freeze([
  // Math 1 — High Math (60%)
  { id: 'hm-m1-limit', subject: 'math1', branch: '高数', title: '极限与连续', weightPct: 10, keywords: ['极限', '连续', '无穷小', '泰勒', '洛必达', '第1讲'] },
  { id: 'hm-m1-diff', subject: 'math1', branch: '高数', title: '一元微分与中值定理', weightPct: 12, keywords: ['导数', '微分', '中值', '罗尔', '拉格朗日', '柯西', '单调', '极值'] },
  { id: 'hm-m1-int', subject: 'math1', branch: '高数', title: '一元积分与反常积分', weightPct: 10, keywords: ['不定积分', '定积分', '反常积分', '变限积分', '几何应用'] },
  { id: 'hm-m1-multi', subject: 'math1', branch: '高数', title: '多元微积分与重积分', weightPct: 10, keywords: ['多元', '偏导', '全微分', '二重积分', '三重积分', '条件极值'] },
  { id: 'hm-m1-vec', subject: 'math1', branch: '高数', title: '曲面积分与场论(数一)', weightPct: 8, keywords: ['曲线积分', '曲面积分', '格林', '高斯', '斯托克斯', '旋度', '散度'] },
  { id: 'hm-m1-ode', subject: 'math1', branch: '高数', title: '微分方程与无穷级数', weightPct: 10, keywords: ['微分方程', '级数', '幂级数', '傅里叶', '收敛'] },
  // Math 1 — Linear Algebra (20%)
  { id: 'hm-m1-mat', subject: 'math1', branch: '线代', title: '行列式矩阵与秩', weightPct: 6, keywords: ['行列式', '矩阵', '逆矩阵', '伴随', '初等变换', '秩'] },
  { id: 'hm-m1-vecsp', subject: 'math1', branch: '线代', title: '向量组与线性方程组', weightPct: 7, keywords: ['向量', '线性相关', '线性方程组', '基础解系', '极大无关组'] },
  { id: 'hm-m1-eigen', subject: 'math1', branch: '线代', title: '特征值相似与二次型', weightPct: 7, keywords: ['特征值', '特征向量', '相似', '对角化', '二次型', '正定', '合同'] },
  // Math 1 — Probability & Statistics (20%)
  { id: 'hm-m1-prob1', subject: 'math1', branch: '概统', title: '随机事件与一维分布', weightPct: 6, keywords: ['概率', '贝叶斯', '全概率', '分布函数', '正态', '指数分布'] },
  { id: 'hm-m1-prob2', subject: 'math1', branch: '概统', title: '多维变量与数字特征', weightPct: 7, keywords: ['二维', '边缘分布', '条件分布', '期望', '方差', '协方差', '相关系数'] },
  { id: 'hm-m1-stat', subject: 'math1', branch: '概统', title: '抽样分布与参数估计', weightPct: 7, keywords: ['数理统计', '卡方', 't分布', 'F分布', '矩估计', '最大似然', '置信区间', '假设检验'] },
  // Xidian 841 (8 core chapters)
  { id: 'hm-841-ch2', subject: 'mech841', branch: '841', title: 'Ch2 机构自由度', weightPct: 8, keywords: ['自由度', '复合铰链', '局部自由度', '虚约束', '高副低代', '第2章'] },
  { id: 'hm-841-ch3', subject: 'mech841', branch: '841', title: 'Ch3 瞬心与运动分析', weightPct: 14, keywords: ['瞬心', '三心定理', '速度', '加速度', '矢量', '哥氏', '第3章'] },
  { id: 'hm-841-ch4', subject: 'mech841', branch: '841', title: 'Ch4 力分析与自锁', weightPct: 8, keywords: ['力分析', '自锁', '摩擦角', '摩擦圆', '效率', '第4章'] },
  { id: 'hm-841-ch6', subject: 'mech841', branch: '841', title: 'Ch5-6 平衡与飞轮', weightPct: 6, keywords: ['平衡', '静平衡', '动平衡', '飞轮', '速度波动', '盈亏功', '第5章', '第6章'] },
  { id: 'hm-841-ch8', subject: 'mech841', branch: '841', title: 'Ch8 平面连杆设计', weightPct: 18, keywords: ['连杆', '四杆', '曲柄', '急回', '行程速比', '极位夹角', '传动角', '第8章'] },
  { id: 'hm-841-ch9', subject: 'mech841', branch: '841', title: 'Ch9 凸轮机构设计', weightPct: 14, keywords: ['凸轮', '压力角', '基圆', '反转法', '偏置', '失真', '第9章'] },
  { id: 'hm-841-ch10', subject: 'mech841', branch: '841', title: 'Ch10 齿轮机构设计', weightPct: 18, keywords: ['齿轮', '渐开线', '根切', '变位', '啮合', '斜齿轮', '蜗杆', '第10章'] },
  { id: 'hm-841-ch11', subject: 'mech841', branch: '841', title: 'Ch11 轮系传动比', weightPct: 14, keywords: ['轮系', '周转', '行星', '差动', '复合轮系', '传动比', '第11章'] }
]);

/**
 * Infer whether a study block is passive lecture vs active problem-solving.
 */
export function inferSessionActivityType(taskTitle = '', mode = 'standard') {
  if (mode === 'mock_exam') return 'mock_exam';
  const t = String(taskTitle || '');
  if (/盲做|默写|白纸|复盘|重做/.test(t)) return 'blind_retest';
  if (/刷题|1000题|880|660|真题|习题|课后题|模考|套卷|作图|计算/.test(t)) return 'practice';
  if (/听课|基础课|强化课|30讲|36讲|视频|网课|精讲|导学|看书|教材/.test(t)) return 'lecture';
  return 'practice';
}

/**
 * Anti-Pseudo-Diligence 1:2 Gate:
 * Monitors lecture vs practice minutes on Math 1 + 841 over the last N days.
 * Triggers red guardrail if lecture share exceeds 40% (target <= 33%, i.e., 1:2 lecture:practice).
 */
export function computeLecturePracticeRatio(sessions = [], windowDays = 7, asOfDate = null) {
  const cutoffMs = asOfDate
    ? Date.parse(`${asOfDate}T23:59:59Z`) - windowDays * 86_400_000
    : null;

  let lectureMinutes = 0;
  let practiceMinutes = 0;

  for (const s of sessions) {
    if (!s || (s.subject !== 'math1' && s.subject !== 'mech841')) continue;
    if (cutoffMs !== null && s.planDate) {
      const dMs = Date.parse(`${s.planDate}T12:00:00Z`);
      if (!Number.isNaN(dMs) && dMs < cutoffMs) continue;
    }
    const mins = Math.max(0, Math.round((s.actualSeconds || 0) / 60));
    if (mins === 0) continue;
    const act = s.activityType || inferSessionActivityType(s.taskTitle, s.mode);
    if (act === 'lecture') {
      lectureMinutes += mins;
    } else {
      practiceMinutes += mins;
    }
  }

  const totalMinutes = lectureMinutes + practiceMinutes;
  const lectureShare = totalMinutes > 0 ? lectureMinutes / totalMinutes : 0;
  const practiceShare = totalMinutes > 0 ? practiceMinutes / totalMinutes : 0;
  const practiceToLectureRatio =
    lectureMinutes > 0 ? Number((practiceMinutes / lectureMinutes).toFixed(2)) : practiceMinutes > 0 ? 9.9 : 0;
  const triggered = totalMinutes >= 60 && lectureShare > 0.4;

  return {
    windowDays,
    lectureMinutes,
    practiceMinutes,
    totalMinutes,
    lectureShare: Number(lectureShare.toFixed(3)),
    practiceShare: Number(practiceShare.toFixed(3)),
    practiceToLectureRatio,
    triggered,
    headline: triggered
      ? `听课占比 ${Math.round(lectureShare * 100)}%（超 1:2 红线）· 下轮先刷题再开新课`
      : totalMinutes > 0
      ? `听课:刷题 = 1:${practiceToLectureRatio}（刷题占比 ${Math.round(practiceShare * 100)}%）`
      : '暂无足够记录'
  };
}

/**
 * Match a task/mistake string to the closest Xidian 841 3-second pitfall checklist.
 */
export function match841Checklist(text = '') {
  const hay = String(text || '').toLowerCase();
  if (!hay) return XIDIAN_841_CHECKLISTS[0];
  let best = XIDIAN_841_CHECKLISTS[0];
  let bestHits = 0;
  for (const item of XIDIAN_841_CHECKLISTS) {
    let hits = 0;
    for (const kw of item.keywords) {
      if (hay.includes(kw.toLowerCase())) hits += 1;
    }
    if (hits > bestHits) {
      bestHits = hits;
      best = item;
    }
  }
  return best;
}

/**
 * Compute Red / Yellow / Green Syllabus Weakness Heatmap across Math 1 & Xidian 841.
 */
export function computeWeaknessHeatmap(mistakes = [], sessions = [], mockResults = []) {
  return SYLLABUS_HEATMAP_TOPICS.map((topic) => {
    let forgotCount = 0;
    let fuzzyCount = 0;
    let masteredCount = 0;
    let practiceMinutes = 0;
    let mockWeakHits = 0;

    const matchText = (txt) => {
      const hay = String(txt || '').toLowerCase();
      return topic.keywords.some((kw) => hay.includes(kw.toLowerCase()));
    };

    for (const m of mistakes) {
      if (!m || m.archived || m.subject !== topic.subject) continue;
      const joined = `${m.bookRef || ''} ${m.coreInsight || ''} ${(m.errorTags || []).join(' ')}`;
      if (matchText(joined)) {
        if (m.masteryLevel === 'forgot') forgotCount += 1;
        else if (m.masteryLevel === 'fuzzy') fuzzyCount += 1;
        else masteredCount += 1;
      }
    }

    for (const s of sessions) {
      if (!s || s.subject !== topic.subject) continue;
      if (matchText(s.taskTitle)) {
        practiceMinutes += Math.round((s.actualSeconds || 0) / 60);
      }
    }

    for (const mr of mockResults) {
      if (!mr || mr.subject !== topic.subject) continue;
      if (matchText(mr.weakNote || mr.title)) {
        mockWeakHits += 1;
      }
    }

    const riskPoints = forgotCount * 3 + fuzzyCount * 1.5 + mockWeakHits * 2 - masteredCount * 1.2;
    let status = 'untouched';
    if (forgotCount > 0 || riskPoints >= 3) {
      status = 'red';
    } else if (fuzzyCount > 0 || mockWeakHits > 0 || (practiceMinutes > 0 && practiceMinutes < 45)) {
      status = 'yellow';
    } else if (practiceMinutes >= 45 || masteredCount > 0) {
      status = 'green';
    }

    return {
      ...topic,
      forgotCount,
      fuzzyCount,
      masteredCount,
      practiceMinutes,
      status
    };
  });
}

/**
 * Build concise Weekly 400-Point Score Checkup (西电机电 400 分进度体检单) + Web AI Prompt.
 */
export function buildWeeklyScoreCheckup({
  asOfDate,
  sessions = [],
  mistakes = [],
  mockResults = [],
  feynmanNotes = [],
  energyLogs = []
}) {
  const ratio = computeLecturePracticeRatio(sessions, 7, asOfDate);
  const heatmap = computeWeaknessHeatmap(mistakes, sessions, mockResults);
  const redTopics = heatmap.filter((t) => t.status === 'red');
  const yellowTopics = heatmap.filter((t) => t.status === 'yellow');

  const causeCounts = {
    思路断层: 0,
    审题漏条件: 0,
    计算手滑: 0,
    公式记混: 0
  };
  for (const m of mistakes) {
    if (m.errorCause && Object.prototype.hasOwnProperty.call(causeCounts, m.errorCause)) {
      causeCounts[m.errorCause] += 1;
    } else if (Array.isArray(m.errorTags)) {
      for (const tag of m.errorTags) {
        if (Object.prototype.hasOwnProperty.call(causeCounts, tag)) {
          causeCounts[tag] += 1;
        }
      }
    }
  }
  const topCause = Object.entries(causeCounts).sort((a, b) => b[1] - a[1])[0];

  const subjectMins = { math1: 0, mech841: 0, english1: 0, politics: 0 };
  for (const s of sessions) {
    if (s && s.subject in subjectMins) {
      subjectMins[s.subject] += Math.round((s.actualSeconds || 0) / 60);
    }
  }
  const totalMins = Object.values(subjectMins).reduce((a, b) => a + b, 0);
  const mathSharePct = totalMins > 0 ? Math.round((subjectMins.math1 / totalMins) * 100) : 0;

  const latestMocks = mockResults.slice(0, 3);
  const latestFeynman = feynmanNotes.slice(0, 3);

  const prompt = [
    `# 西电机电 2028（数学一 / 英语一 / 841 机械原理）· 周度 400 分提分体检（${asOfDate}）`,
    '',
    '你是严谨、不废话、直接给提分动作的西电机电 400+ 直系学长。只根据下方硬数据输出 3 条下周必改动作（共 ≤ 260 字）：',
    '',
    `## 1. 投入与防伪勤奋比（1:2 门禁）`,
    `- 数学一 ${subjectMins.math1}m（占比 ${mathSharePct}%）｜841 ${subjectMins.mech841}m｜英语一 ${subjectMins.english1}m｜政治 ${subjectMins.politics}m`,
    `- 听课 ${ratio.lectureMinutes}m vs 刷题 ${ratio.practiceMinutes}m（${ratio.headline}）`,
    '',
    `## 2. 考纲红黄灯薄弱点 & 错因分布`,
    `- 红灯章节：${redTopics.map((t) => `${t.title}(忘${t.forgotCount})`).join('、') || '暂无'}`,
    `- 黄灯章节：${yellowTopics.map((t) => t.title).join('、') || '暂无'}`,
    `- 错因统计：思路断层 ${causeCounts.思路断层} / 审题漏条件 ${causeCounts.审题漏条件} / 计算手滑 ${causeCounts.计算手滑} / 公式记混 ${causeCounts.公式记混}`,
    '',
    `## 3. 限时模考与费曼盲写`,
    latestMocks.length > 0
      ? latestMocks.map((m) => `- ${m.date} ${m.title}：${m.score}/${m.totalScore} 分，超时 ${m.overtimeMinutes}m`).join('\n')
      : '- 本周尚未进行限时模考',
    latestFeynman.length > 0
      ? `- 最近费曼收尾：${latestFeynman[0].bullets.filter(Boolean).join('；')}`
      : '- 本周暂无费曼收尾记录',
    '',
    `## 4. 精力基线`,
    energyLogs[0]
      ? `- 最近日结（${energyLogs[0].date}）：睡眠 ${energyLogs[0].sleepHours}h / 精力 ${energyLogs[0].energyScore}/5`
      : '- 暂未记录精力'
  ].join('\n');

  return {
    asOfDate,
    subjectMins,
    mathSharePct,
    lecturePractice: ratio,
    redTopics,
    yellowTopics,
    causeCounts,
    topErrorCause: topCause && topCause[1] > 0 ? topCause[0] : '暂无显著偏科错因',
    prompt
  };
}
