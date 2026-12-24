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
    formula: 'F = 3n - 2P_L - P_H - F_局部 + F_虚约束',
    note: '核对复合铰链（m个构件汇交计 m-1 个低副）、滚子局部自由度及对称/平行四边形虚约束。',
    keywords: ['自由度', '机构', '复合铰链', '虚约束', '局部自由度', '841', 'dof']
  },
  {
    id: 'f-841-flywheel',
    subject: 'mech841',
    title: '飞轮转动惯量与速度波动调节（孙桓第6章）',
    formula: 'J_F = ΔW_max / (ω_m² · δ) - J_m',
    note: '最大盈亏功 ΔW_max 由能量指示图求极值差；δ = (ω_max - ω_min) / ω_m。',
    keywords: ['飞轮', '转动惯量', '速度波动', '盈亏功', '不均匀系数', '841']
  },
  {
    id: 'f-841-gear',
    subject: 'mech841',
    title: '渐开线标准直齿圆柱齿轮基本公式（孙桓第10章）',
    formula: 'd = mz,  d_b = mz cosα,  h_a = h_a* m,  z_min = 2h_a* / sin²α = 17',
    note: '正确啮合条件：m1=m2 且 α1=α2；标准压力角 α=20°，h_a*=1，c*=0.25。',
    keywords: ['齿轮', '渐开线', '根切', '最少齿数', '变位', '啮合', '841']
  },
  {
    id: 'f-841-geartrain',
    subject: 'mech841',
    title: '周转轮系转化机构传动比公式（孙桓第11章）',
    formula: 'i_{1k}^H = (ω_1 - ω_H) / (ω_k - ω_H) = (-1)^m · (各从动轮齿数积 / 各主动轮齿数积)',
    note: '仅适用于轴线平行或相交的定轴转化机构；先拆清基本周转轮系与定轴轮系。',
    keywords: ['轮系', '周转轮系', '复合轮系', '传动比', '转化机构', '841']
  },
  {
    id: 'f-841-k-ratio',
    subject: 'mech841',
    title: '曲柄摇杆急回特性与行程速比系数 K（孙桓第8章）',
    formula: 'K = (180° + θ) / (180° - θ),   θ = 180° · (K - 1) / (K + 1)',
    note: '极位夹角 θ > 0 才有急回特性；最小传动角 γ_min 出现在曲柄与机架共线的两位置之一。',
    keywords: ['连杆', '四杆', '急回', '行程速比', '极位夹角', '传动角', '841']
  },
  {
    id: 'f-m1-taylor',
    subject: 'math1',
    title: '常用麦克劳林展开式（张宇30讲·高数）',
    formula: 'sin x = x - x³/6 + o(x³);  ln(1+x) = x - x²/2 + x³/3 + o(x³);  (1+x)^α = 1 + αx + α(α-1)x²/2 + o(x²)',
    note: '加减法求极限遵循“上下同阶”展开，避免直接对加减项做低阶等价替换。',
    keywords: ['泰勒', '麦克劳林', '极限', '等价无穷小', '高数', '数学']
  },
  {
    id: 'f-m1-green',
    subject: 'math1',
    title: '格林公式与高斯公式（数一重难点）',
    formula: '∮_L Pdx + Qdy = ∬_D (∂Q/∂x - ∂P/∂y) dxdy;   ∯_Σ Pdydz + Qdzdx + Rdxdy = ∭_Ω (∂P/∂x + ∂Q/∂y + ∂R/∂z) dv',
    note: '务必核查区域内是否存在奇点（如原点），若有奇点须挖洞补线并检查方向（外正内负）。',
    keywords: ['格林', '高斯', '斯托克斯', '曲线积分', '曲面积分', '数一', '数学']
  },
  {
    id: 'f-m1-eigen',
    subject: 'math1',
    title: '实对称矩阵相似对角化与合同（线代）',
    formula: 'Q^T A Q = Q^{-1} A Q = Λ,   tr(A) = Σλ_i,   |A| = Πλ_i',
    note: '实对称矩阵不同特征值对应的特征向量必正交；重特征值需做施密特正交化与单位化。',
    keywords: ['特征值', '实对称', '正交', '对角化', '二次型', '线代', '数学']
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
