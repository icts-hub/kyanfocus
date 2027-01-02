/**
 * Local zero-latency Spotlight (Alt + Space) Chinese command parser & built-in formula lookup
 * Covers:
 *   - Focus start:     "开 50 数学", "开始 90 机械原理", "微启动 10 英语"
 *   - Rollover/defer:  "延 机械原理", "顺延 数学 分摊"
 *   - Mistake capture: "记 错题 1000题 P14", "记 错题 880 P45 #3"
 *   - Thought dump:    "杂 取快递", "杂念 提交实验报告"
 *   - Formula cards:   fuzzy search across Math 1 & Xidian 841 Mechanical Principles
 */

const SUBJECT_ALIASES = [
  { subject: 'math1', label: '数学一', tokens: ['数学一', '数一', '数学', '高数', '线代', '概统', 'math'] },
  { subject: 'mech841', label: '841 机械原理', tokens: ['机械原理', '机原', '机械', '841', '专业课', 'mech'] },
  { subject: 'english1', label: '英语一', tokens: ['英语一', '英一', '英语', '单词', '阅读', 'english'] },
  { subject: 'politics', label: '政治', tokens: ['政治', '马原', '肖四', '肖八', 'politics'] }
];

export const BUILTIN_FORMULA_CARDS = Object.freeze([
  {
    id: 'f-841-dof',
    subject: 'mech841',
    title: '平面机构自由度公式（孙桓第2章）',
    prompt: '写出平面机构自由度计算公式，并说出必须剔除的三类特殊约束。',
    formula: 'F = 3n - 2P_L - P_H - F_局部 + F_虚约束',
    note: '核对复合铰链（m个构件汇交计 m-1 个低副）、滚子局部自由度及对称/平行四边形虚约束。',
    keywords: ['自由度', '机构', '复合铰链', '虚约束', '局部自由度', '841', 'dof']
  },
  {
    id: 'f-841-instant-center',
    subject: 'mech841',
    title: '三心定理与速度瞬心数量（孙桓第3章）',
    prompt: 'N 个构件组成的平面机构共有多少个瞬心？三心定理的核心结论是什么？',
    formula: 'K = N(N - 1) / 2；三个彼此作平面相对运动的构件的三个瞬心必在同一直线上',
    note: '转动副中心即相对瞬心；移动副瞬心在垂直于导路方向的无穷远处；高副纯滚动瞬心在接触点，有滑动则在公法线上。',
    keywords: ['瞬心', '三心定理', '速度分析', '移动副', '高副', '841']
  },
  {
    id: 'f-841-selflock',
    subject: 'mech841',
    title: '机械效率与自锁条件（孙桓第4章）',
    prompt: '机械自锁的两种等价判据是什么？移动副与转动副摩擦角/摩擦圆如何画？',
    formula: 'η ≤ 0（或驱动力作用下有效阻力 Q ≤ 0）；摩擦角 φ = arctan(f)，摩擦圆半径 ρ = f_v · r',
    note: '移动副反力偏斜于法线一侧且阻碍相对运动；转动副反力切于摩擦圆且对轴心力矩与相对角速度反向。',
    keywords: ['自锁', '机械效率', '摩擦角', '摩擦圆', '力分析', '841']
  },
  {
    id: 'f-841-balance',
    subject: 'mech841',
    title: '刚性转子静平衡与动平衡条件（孙桓第5章）',
    prompt: '静平衡与动平衡分别适用于哪类转子？列出二者的平衡矢量方程。',
    formula: '静平衡(b/D < 0.2)：Σm_i r_i = 0；动平衡(b/D ≥ 0.2)：ΣF = 0 且 ΣM = 0（需至少两平衡基面）',
    note: '动平衡的转子一定静平衡，静平衡的转子不一定动平衡。',
    keywords: ['平衡', '静平衡', '动平衡', '转子', '质径积', '841']
  },
  {
    id: 'f-841-flywheel',
    subject: 'mech841',
    title: '飞轮转动惯量与速度波动调节（孙桓第6章）',
    prompt: '给出飞轮转动惯量 J_F 近似公式，并说明最大盈亏功 ΔW_max 如何由能量指示图求得。',
    formula: 'J_F = ΔW_max / (ω_m² · δ) - J_m',
    note: '最大盈亏功 ΔW_max 由能量指示图求极值差；δ = (ω_max - ω_min) / ω_m；飞轮装在高速轴可显著减小体积质量。',
    keywords: ['飞轮', '转动惯量', '速度波动', '盈亏功', '不均匀系数', '841']
  },
  {
    id: 'f-841-k-ratio',
    subject: 'mech841',
    title: '曲柄摇杆急回特性与行程速比系数 K（孙桓第8章）',
    prompt: '写出行程速比系数 K 与极位夹角 θ 的关系，并指出最小传动角 γ_min 出现位置。',
    formula: 'K = (180° + θ) / (180° - θ),   θ = 180° · (K - 1) / (K + 1)',
    note: '极位夹角 θ > 0 才有急回特性；最小传动角 γ_min 出现在曲柄与机架共线的两位置之一。',
    keywords: ['连杆', '四杆', '急回', '行程速比', '极位夹角', '传动角', '841']
  },
  {
    id: 'f-841-cam',
    subject: 'mech841',
    title: '凸轮机构压力角与基圆半径关系（孙桓第9章）',
    prompt: '写出偏置直动从动件盘形凸轮的压力角公式，说明如何合理选择偏置方向以减小推程压力角。',
    formula: 'tan α = (ds/dδ ∓ e) / (s_0 + s),   s_0 = √(r_0² - e²)',
    note: '偏置方向使导路偏向凸轮回转中心使推程速度矢量与偏距反向（取减号）可减小推程压力角；基圆半径 r_0 越大压力角越小。',
    keywords: ['凸轮', '压力角', '基圆半径', '偏置', '失真', '841']
  },
  {
    id: 'f-841-gear',
    subject: 'mech841',
    title: '渐开线标准直齿圆柱齿轮基本公式（孙桓第10章）',
    prompt: '写出分度圆/基圆/齿顶高/不根切最少齿数公式，及一对直齿轮正确啮合条件。',
    formula: 'd = mz,  d_b = mz cosα,  h_a = h_a* m,  z_min = 2h_a* / sin²α = 17',
    note: '正确啮合条件：m1=m2 且 α1=α2；标准压力角 α=20°，h_a*=1，c*=0.25；中心距变动时 α′ 满足 a cosα = a′ cosα′。',
    keywords: ['齿轮', '渐开线', '根切', '最少齿数', '变位', '啮合', '841']
  },
  {
    id: 'f-841-geartrain',
    subject: 'mech841',
    title: '周转轮系转化机构传动比公式（孙桓第11章）',
    prompt: '写出周转轮系转化机构传动比公式，说明 (-1)^m 中 m 的含义及符号判定规则。',
    formula: 'i_{1k}^H = (ω_1 - ω_H) / (ω_k - ω_H) = (-1)^m · (各从动轮齿数积 / 各主动轮齿数积)',
    note: 'm 为转化机构中外啮合圆柱齿轮对数；空间圆锥齿轮须用画箭头法判断正负，不能套用 (-1)^m。',
    keywords: ['轮系', '周转轮系', '复合轮系', '传动比', '转化机构', '841']
  },
  {
    id: 'f-m1-taylor',
    subject: 'math1',
    title: '常用麦克劳林展开式（张宇30讲·高数）',
    prompt: '默写 sin x、tan x、ln(1+x)、(1+x)^α 展开至 x³ 项，说明加减极限展开原则。',
    formula: 'sin x = x - x³/6 + o(x³);  tan x = x + x³/3 + o(x³);  ln(1+x) = x - x²/2 + x³/3 + o(x³)',
    note: '加减法求极限遵循“上下同阶”展开，避免直接对加减项做低阶等价替换。',
    keywords: ['泰勒', '麦克劳林', '极限', '等价无穷小', '高数', '数学']
  },
  {
    id: 'f-m1-mvt',
    subject: 'math1',
    title: '中值定理辅助函数构造思路（数一高数）',
    prompt: '遇到含 f′(ξ) + g(ξ)f(ξ) = 0 或双中值 ξ, η 的证明题，首选哪两条构造路径？',
    formula: '一阶线性：F(x) = f(x)·e^{∫g(x)dx}；双中值：先柯西/拉格朗日配比，或拆区间 [a,c]、[c,b]',
    note: '看到 f″(ξ) 立刻联想泰勒中值定理在端点或中点展开，消去一阶导项。',
    keywords: ['中值定理', '罗尔', '拉格朗日', '柯西', '泰勒', '辅助函数', '数学']
  },
  {
    id: 'f-m1-green',
    subject: 'math1',
    title: '格林公式与高斯公式（数一重难点）',
    prompt: '写出格林公式与高斯公式，并说出区域含奇点时必须执行的操作。',
    formula: '∮_L Pdx + Qdy = ∬_D (∂Q/∂x - ∂P/∂y) dxdy;   ∯_Σ Pdydz + Qdzdx + Rdxdy = ∭_Ω (∂P/∂x + ∂Q/∂y + ∂R/∂z) dv',
    note: '务必核查区域内是否存在奇点（如原点），若有奇点须挖洞补线/补面并检查方向（外正内负）。',
    keywords: ['格林', '高斯', '斯托克斯', '曲线积分', '曲面积分', '数一', '数学']
  },
  {
    id: 'f-m1-series',
    subject: 'math1',
    title: '级数收敛判别与傅里叶展开（数一专属）',
    prompt: '狄利克雷收敛定理在间断点处的收敛值是什么？写出正项级数判别优先级。',
    formula: 'S(x_0) = [f(x_0^-) + f(x_0^+)] / 2；正项级数：必要条件 → 比值/根值 → 比较/积分判别',
    note: '幂级数求收敛域务必单独检验左右两个端点的敛散性！',
    keywords: ['级数', '傅里叶', '幂级数', '收敛域', '狄利克雷', '数一', '数学']
  },
  {
    id: 'f-m1-eigen',
    subject: 'math1',
    title: '实对称矩阵相似对角化与合同（线代）',
    prompt: '实对称矩阵正交对角化的核心性质是什么？相似与合同的判定差异是什么？',
    formula: 'Q^T A Q = Q^{-1} A Q = Λ,   tr(A) = Σλ_i,   |A| = Πλ_i',
    note: '相似看特征值相同（实对称矩阵充要）；合同看正负惯性指数 (p, q) 相同；重特征值须做施密特正交化与单位化。',
    keywords: ['特征值', '实对称', '正交', '对角化', '二次型', '合同', '线代', '数学']
  },
  {
    id: 'f-m1-prob',
    subject: 'math1',
    title: '数理统计三大抽样分布构造（概率论）',
    prompt: '写出 χ²(n)、t(n)、F(n1, n2) 分布的标准构造形式及样本方差 S² 的抽样分布。',
    formula: '(n-1)S²/σ² ~ χ²(n-1);   (X̄-μ)/(S/√n) ~ t(n-1);   F = (X/n1)/(Y/n2)',
    note: '使用 t/F 分布前必须验证分子分母相互独立，且正态总体下 X̄ 与 S² 相互独立。',
    keywords: ['抽样分布', '卡方', 't分布', 'F分布', '置信区间', '概率论', '数学']
  },
  {
    id: 'f-e1-reading',
    subject: 'english1',
    title: '英语一阅读干扰项四大高频特征（唐迟方法论）',
    prompt: '快速回忆考研英语一阅读错误选项最常见的 4 类陷阱信号。',
    formula: '1. 偷换概念/主语错位  2. 过度推理/绝对词(only/never)  3. 因果倒置/无中生有  4. 局部细节冒充主旨',
    note: '转折词（however / yet / actually）与首末段中心句往往直接锁定正确选项的同义改写。',
    keywords: ['阅读', '干扰项', '同义改写', '转折', '英语一', '英语']
  }
]);

function detectSubject(text) {
  const lower = text.toLowerCase();
  for (const entry of SUBJECT_ALIASES) {
    if (entry.tokens.some((tok) => lower.includes(tok))) {
      return { subject: entry.subject, label: entry.label };
    }
  }
  return null;
}

export function searchFormulas(query) {
  const q = query.trim().replace(/^(?:搜|搜索|查|公式)\s+/, '').toLowerCase();
  if (!q) return [];
  return BUILTIN_FORMULA_CARDS.filter((card) => {
    const haystack = `${card.title} ${card.formula} ${card.note} ${card.keywords.join(' ')}`.toLowerCase();
    return q.split(/\s+/).every((part) => haystack.includes(part));
  });
}

/**
 * Parse a Spotlight input string into a structured action intent.
 */
export function parseSpotlightCommand(rawInput) {
  const input = String(rawInput ?? '').trim();
  if (!input) {
    return { type: 'empty', raw: input };
  }

  // 1. Start focus: "开 50 数学" / "开始 90 机械原理" / "微启动 10 数学"
  const startMatch = /^(?:开|开始|专注|微启动)\s*(?:(\d+)\s*(?:分钟|分|m|min)?)?\s*(.*)$/i.exec(input);
  if (startMatch) {
    const isMicro = input.startsWith('微启动');
    const minutes = startMatch[1] ? Number(startMatch[1]) : isMicro ? 10 : 50;
    const rest = startMatch[2] || '';
    const subj = detectSubject(rest) ?? { subject: 'math1', label: '数学一' };
    return {
      type: 'start_focus',
      mode: isMicro || minutes <= 10 ? 'micro_start_10m' : 'standard',
      minutes: Math.max(5, Math.min(240, minutes)),
      subject: subj.subject,
      subjectLabel: subj.label,
      raw: input
    };
  }

  // 2. Shelve / pause & reflow: "搁置 5 天" / "暂停 7" / "从今天重排" / "重排计划"
  const shelveMatch = /^(?:搁置|暂停|休战|停学)\s*(\d+)\s*(?:天|日|d)?$/i.exec(input);
  if (shelveMatch) {
    const days = Math.max(1, Math.min(60, Number(shelveMatch[1])));
    return {
      type: 'shelve_days',
      days,
      raw: input
    };
  }
  if (/^(?:从今天重排|重排计划|重新排程|归档重排|恢复学习)$/.test(input)) {
    return {
      type: 'reflow_from_today',
      raw: input
    };
  }

  // 3. Defer / rollover: "延 机械原理" / "顺延 数学 分摊"
  const deferMatch = /^(?:延|顺延|推迟|重排)\s+(.*)$/i.exec(input);
  if (deferMatch) {
    const rest = deferMatch[1];
    const subj = detectSubject(rest);
    const strategy = /分摊|均匀|阶段/.test(rest) ? 'spread_phase' : 'defer_next_day';
    return {
      type: 'defer_subject',
      subject: subj?.subject ?? null,
      subjectLabel: subj?.label ?? '全部未完成科目',
      strategy,
      raw: input
    };
  }

  // 3. Quick mistake card: "记 错题 1000题 P14 #1.8" / "错题 880 P45"
  const mistakeMatch = /^(?:记\s*错题|错题)\s+(.*)$/i.exec(input);
  if (mistakeMatch) {
    const payload = mistakeMatch[1].trim();
    const pageMatch = /[Pp页]\s*(\d+)/.exec(payload);
    const qMatch = /[#第题]\s*([0-9]+(?:[.-][0-9]+)?)/.exec(payload);
    const subj = detectSubject(payload) ?? (/841|孙桓|机械/.test(payload) ? { subject: 'mech841', label: '841 机械原理' } : { subject: 'math1', label: '数学一' });
    const bookRef = payload
      .replace(/[Pp页]\s*\d+/g, '')
      .replace(/[#第题]\s*[0-9]+(?:[.-][0-9]+)?/g, '')
      .trim() || '错题速记';

    return {
      type: 'log_mistake',
      subject: subj.subject,
      subjectLabel: subj.label,
      bookRef,
      pageNo: pageMatch ? pageMatch[1] : null,
      questionNo: qMatch ? qMatch[1] : null,
      raw: input
    };
  }

  // 4. Thought dump: "杂 取快递" / "杂念 交实验报告"
  const thoughtMatch = /^(?:杂|杂念|暂存)\s+(.*)$/i.exec(input);
  if (thoughtMatch) {
    return {
      type: 'thought_dump',
      content: thoughtMatch[1].trim(),
      raw: input
    };
  }

  // 5. Fallback: Formula card fuzzy search
  const formulas = searchFormulas(input);
  if (formulas.length > 0) {
    return {
      type: 'formula_lookup',
      matches: formulas,
      raw: input
    };
  }

  return {
    type: 'search_tasks',
    query: input,
    raw: input
  };
}
