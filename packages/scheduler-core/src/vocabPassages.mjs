/**
 * Contextual Article-Driven Vocabulary Engine (以文记词 · 考研英语一专属语境精读)
 * - 6 built-in Kaoyan English-1 style micro-passages weaving all 20 verified tricky words
 *   (熟词僻义) + 10 high-frequency academic words into real exam prose.
 * - Pure inflection-aware highlighter, sentence extractor, ¥0 Web AI passage prompt generator,
 *   and universal JSON/plain-text passage importer.
 */

import { ENGLISH1_TRICKY_VOCAB } from './examBanks.mjs';

export const BUILTIN_VOCAB_PASSAGES = Object.freeze([
  {
    id: 'vp-tech-regulation',
    title: 'Calibrating Algorithmic Oversight',
    zhTitle: '精准校准算法监管',
    topic: '科技监管',
    estimatedMinutes: 5,
    targetWords: [
      {
        word: 'blanket',
        familiarMeaning: '毯子',
        examMeaning: '一刀切的；总括的',
        collocation: 'impose a blanket ban'
      },
      {
        word: 'address',
        familiarMeaning: '地址；演讲',
        examMeaning: '着手解决；应对',
        collocation: 'address structural flaws'
      },
      {
        word: 'conduct',
        familiarMeaning: '指挥；传导',
        examMeaning: '行为准则；组织实施',
        collocation: 'code of conduct'
      },
      {
        word: 'design',
        familiarMeaning: '设计',
        examMeaning: '故意（by design）；企图',
        collocation: 'occur by design'
      },
      {
        word: 'fuel',
        familiarMeaning: '燃料',
        examMeaning: '加剧；刺激；助长',
        collocation: 'fuel public anxiety'
      }
    ],
    paragraphs: [
      'When automated decision systems misfire, lawmakers often face pressure to impose a blanket ban on emerging tools. Yet seasoned regulators warn that sweeping prohibitions rarely address the underlying data flaws that caused the failure in the first place.',
      'Instead, recent policy drafts emphasize enforceable standards of ethical conduct across engineering teams. Evidence suggests that several high-profile leaks did not stem from accidental bugs; rather, opaque tracking hooks were left enabled by design to boost engagement.',
      'While sensational headlines continue to fuel public anxiety, targeted audits offer a steadier path: they hold developers accountable without freezing genuine technical progress.'
    ],
    zhTranslation: [
      '当自动决策系统失灵时，立法者往往面临压力，要求对新兴工具实施“一刀切”的全面禁令。然而经验丰富的监管者警告称，粗暴的全面禁止很少能真正解决最初导致故障的底层数据缺陷。',
      '相反，近期的政策草案强调在工程团队中推行具有约束力的伦理行为准则。证据表明，几起备受关注的数据泄露并非源于偶然漏洞；恰恰相反，不透明的追踪接口是刻意为之，旨在拉高用户黏性。',
      '尽管耸人听闻的头条仍在不断加剧公众焦虑，但有针对性的审计提供了更稳健的路径：它既让开发者承担责任，又不至于冻结真正的技术进步。'
    ],
    checkQuestion: {
      stem: 'According to the passage, why do seasoned regulators caution against a "blanket ban"?',
      options: [
        'It fails to fix the root data problems while risking useful innovation.',
        'It makes ethical codes of conduct unnecessary for engineering teams.',
        'It proves that high-profile data leaks always happen accidentally.'
      ],
      correctIndex: 0,
      explanation: '第一段转折句 Yet... 指出全面禁令（blanket ban）无法解决底层数据缺陷（address flaws），末段呼应定向审计可避免冻结真正进步。'
    }
  },
  {
    id: 'vp-neuro-plasticity',
    title: 'Sleep, Plasticity, and Complex Reasoning',
    zhTitle: '睡眠、神经可塑性与复杂推演',
    topic: '神经与认知',
    estimatedMinutes: 5,
    targetWords: [
      {
        word: 'faculty',
        familiarMeaning: '院系；教员',
        examMeaning: '认知能力；机能',
        collocation: 'impair critical faculty'
      },
      {
        word: 'plastic',
        familiarMeaning: '塑料',
        examMeaning: '可塑的；易改变适应的',
        collocation: 'remain remarkably plastic'
      },
      {
        word: 'novel',
        familiarMeaning: '长篇小说',
        examMeaning: '新奇的；前所未有的',
        collocation: 'a novel training regimen'
      },
      {
        word: 'yield',
        familiarMeaning: '产量',
        examMeaning: '产出（结果）；屈服让步',
        collocation: 'yield measurable gains'
      }
    ],
    paragraphs: [
      'Students preparing for rigorous quantitative exams frequently sacrifice rest to log extra hours. Neuroscientists counter that chronic sleep loss selectively impairs the critical faculty required to spot hidden constraints in multi-step proofs.',
      'Encouragingly, adult cortical circuits remain far more plastic than twentieth-century textbooks once claimed. In longitudinal trials, a novel recall routine—forcing learners to reconstruct key derivations from blank paper before checking solutions—yielded measurable gains in retention within three weeks.',
      'Short, high-effort retrieval sessions rarely yield to the fatigue trap that turns passive video watching into an illusion of mastery.'
    ],
    zhTranslation: [
      '备战高强度数理考试的学生常常牺牲休息时间来堆砌额外学时。神经科学家反驳称，长期睡眠不足会选择性地削弱关键认知机能，使人难以察觉多步证明中的隐含条件。',
      '令人鼓舞的是，成年人的大脑皮层回路远比二十世纪教科书宣称的更具可塑性。在追踪实验中，一种新颖的提取训练——要求学习者在看答案前先在白纸上重构关键推导——在三周内就产出了可量化的记忆增益。',
      '短时、高强度的主动提取训练几乎不会屈服于疲劳陷阱，而那种陷阱往往会把被动刷视频变成“假性掌握”。'
    ],
    checkQuestion: {
      stem: 'What does "yield to" in the final sentence most closely mean?',
      options: [
        'Produce extra statistical output for researchers',
        'Give way to or fall victim to the fatigue trap',
        'Replace blank-paper retrieval with passive video watching'
      ],
      correctIndex: 1,
      explanation: '上段 yielded gains 考“产出结果”，末段 yield to 考“屈服于/落入（疲劳陷阱）”，一文同时覆盖 yield 两个真题高频僻义。'
    }
  },
  {
    id: 'vp-market-policy',
    title: 'Fine Print and Eroding Trust',
    zhTitle: '保单细则与正在流失的信任',
    topic: '商业与保险',
    estimatedMinutes: 5,
    targetWords: [
      {
        word: 'current',
        familiarMeaning: '当前的',
        examMeaning: '思潮；趋势；暗流',
        collocation: 'a strong current of skepticism'
      },
      {
        word: 'policy',
        familiarMeaning: '政策',
        examMeaning: '保险单；处事原则',
        collocation: 'insurance policy clauses'
      },
      {
        word: 'practice',
        familiarMeaning: '练习',
        examMeaning: '行业惯例；操作做法',
        collocation: 'long-standing industry practices'
      },
      {
        word: 'appeal',
        familiarMeaning: '呼吁',
        examMeaning: '吸引力；上诉',
        collocation: 'lose its appeal'
      },
      {
        word: 'reserve',
        familiarMeaning: '预订；储备',
        examMeaning: '矜持克制；保留意见',
        collocation: 'greet with noticeable reserve'
      }
    ],
    paragraphs: [
      'A strong current of consumer skepticism has swept across retail finance over the past decade. Thousands of homeowners only discovered severe coverage gaps after filing claims under an insurance policy whose exclusions were buried in dense legal jargon.',
      'For years, legacy insurers defended these wording tactics as long-standing industry practices. Yet once comparison platforms exposed hidden deductibles, opaque bundles quickly lost their appeal among younger households.',
      'Although trade associations recently pledged simpler plain-language contracts, independent analysts greeted the voluntary charter with noticeable reserve, noting that past self-regulation rarely survived a single quarter of shrinking margins.'
    ],
    zhTranslation: [
      '过去十年间，一股强烈的消费者怀疑思潮席卷了零售金融领域。成千上万的房主直到提交索赔后才发现严重的保障缺口——他们投保的保险单将免责条款深埋在晦涩的法律术语中。',
      '多年来，传统保险公司将这些措辞策略辩解为由来已久的行业惯例。然而，一旦比价平台曝光了隐藏免赔额，不透明的捆绑方案很快就在年轻家庭中失去了吸引力。',
      '尽管行业协会近期承诺推出更简洁的平实语言合同，独立分析师仍对这份自愿公约抱有明显保留意见，指出过去的行业自律在利润率收窄的短短一个季度内就往往名存实亡。'
    ],
    checkQuestion: {
      stem: 'How did independent analysts respond to the trade associations\' voluntary charter?',
      options: [
        'They viewed it cautiously due to weak past self-regulation.',
        'They immediately endorsed it as a breakthrough in plain language.',
        'They urged insurers to preserve dense legal exclusions.'
      ],
      correctIndex: 0,
      explanation: 'with noticeable reserve 意为“带有明显保留/谨慎怀疑”，呼应后文 noting that past self-regulation rarely survived。'
    }
  },
  {
    id: 'vp-energy-governance',
    title: 'Rewiring the Regional Grid',
    zhTitle: '重塑区域电网治理',
    topic: '公共政策与能源',
    estimatedMinutes: 6,
    targetWords: [
      {
        word: 'drive',
        familiarMeaning: '开车',
        examMeaning: '专项攻坚运动；内驱力',
        collocation: 'a nationwide drive'
      },
      {
        word: 'succeed',
        familiarMeaning: '成功',
        examMeaning: '接替；继……之后',
        collocation: 'succeed legacy plants'
      },
      {
        word: 'table',
        familiarMeaning: '桌子；表格',
        examMeaning: '搁置（美式议案）',
        collocation: 'vote to table the bill'
      },
      {
        word: 'crop',
        familiarMeaning: '庄稼；农作物',
        examMeaning: '突然冒出（crop up）',
        collocation: 'bottlenecks crop up'
      },
      {
        word: 'invest',
        familiarMeaning: '投资',
        examMeaning: '赋予（权力/权威）',
        collocation: 'invest boards with authority'
      },
      {
        word: 'mean',
        familiarMeaning: '意思是；吝啬的',
        examMeaning: '平均值（n.）；简陋的',
        collocation: 'the regional mean'
      }
    ],
    paragraphs: [
      'A nationwide drive to modernize transmission lines is now underway as distributed renewables prepare to succeed aging coal plants. Predictably, supply-chain bottlenecks continue to crop up whenever rural substations wait months for high-voltage transformers.',
      'Even so, parliamentary committees refused to table the grid-reform bill until next winter. Instead, the amended statute invests regional engineering boards with binding authority to coordinate cross-provincial dispatch.',
      'Economists also warn that national averages distort local reality: while the sample mean for household electricity costs looks stable, remote industrial towns pay nearly double during winter peak loads.'
    ],
    zhTranslation: [
      '随着分布式可再生能源准备接替老旧煤电厂，一场全国性的输电线路现代化攻坚运动正全面展开。不出所料，每当农村变电站为高压变压器苦等数月时，供应链瓶颈便会突然冒出。',
      '即便如此，议会委员会仍拒绝将电网改革法案搁置到明年冬天。相反，修订后的法案赋予区域工程委员会具有约束力的权威，以统筹跨省调度。',
      '经济学家还警告称，全国平均数会扭曲局部现实：尽管居民用电成本的样本均值看似平稳，但偏远工业城镇在冬季负荷高峰期支付的电价几乎翻倍。'
    ],
    checkQuestion: {
      stem: 'What does the amended statute do according to paragraph 2?',
      options: [
        'It postpones grid modernization until next winter.',
        'It grants regional boards enforceable dispatch authority.',
        'It equalizes winter electricity prices using the sample mean.'
      ],
      correctIndex: 1,
      explanation: 'invests A with B = 赋予 A 以 B（约束力权威），同义改写为 grants... enforceable authority。'
    }
  },
  {
    id: 'vp-empirical-consensus',
    title: 'When Consensus Meets Scrutiny',
    zhTitle: '当学术共识遭遇严格审视',
    topic: '学术方法论',
    estimatedMinutes: 5,
    targetWords: [
      {
        word: 'empirical',
        familiarMeaning: '经验的',
        examMeaning: '实证的；以实验数据为依据的',
        collocation: 'empirical evidence'
      },
      {
        word: 'consensus',
        familiarMeaning: '一致',
        examMeaning: '学界共识',
        collocation: 'emerging consensus'
      },
      {
        word: 'scrutiny',
        familiarMeaning: '细看',
        examMeaning: '严格审查；审视',
        collocation: 'withstand intense scrutiny'
      },
      {
        word: 'undermine',
        familiarMeaning: '在下面挖',
        examMeaning: '暗中削弱；动摇',
        collocation: 'undermine credibility'
      },
      {
        word: 'pragmatic',
        familiarMeaning: '实际的',
        examMeaning: '务实的；注重实效的',
        collocation: 'a pragmatic framework'
      }
    ],
    paragraphs: [
      'Scientific credibility rests on a demanding principle: even a comfortable textbook consensus must withstand intense scrutiny whenever new empirical measurements arrive. Selective reporting of favorable trials does more than skew one journal issue; it gradually undermines public trust in the entire discipline.',
      'To curb replication failures, several editorial boards have adopted a pragmatic safeguard—requiring authors to register experimental protocols and share raw datasets prior to peer review. Far from slowing discovery, transparent verification filters out noisy claims early.'
    ],
    zhTranslation: [
      '科学公信力建立在一个严苛的原则之上：每当新的实证测量数据出现，即便是令人安心的教科书共识也必须经受严格审视。选择性汇报有利实验结果不仅会扭曲某一期期刊，更会逐步动摇公众对整个学科的信任。',
      '为了遏制复现失败，多个期刊编委会采取了务实的保障措施——要求作者在同行评审前预先注册实验方案并共享原始数据集。透明核验非但没有拖慢科学发现，反而提前过滤掉了噪声结论。'
    ],
    checkQuestion: {
      stem: 'What is the author\'s attitude toward pre-registering experimental protocols?',
      options: [
        'Supportive, because it filters unreliable claims early.',
        'Skeptical, because it slows down genuine scientific discovery.',
        'Indifferent, because textbook consensus rarely changes.'
      ],
      correctIndex: 0,
      explanation: '末句 Far from slowing discovery, transparent verification filters out noisy claims early 明确表明作者持积极支持态度。'
    }
  },
  {
    id: 'vp-engineering-resilience',
    title: 'Precision Mechanisms Under Volatile Loads',
    zhTitle: '波动载荷下的精密机构韧性',
    topic: '工程创新',
    estimatedMinutes: 5,
    targetWords: [
      {
        word: 'volatile',
        familiarMeaning: '挥发的',
        examMeaning: '剧烈波动的；不稳定的',
        collocation: 'volatile torque loads'
      },
      {
        word: 'mitigate',
        familiarMeaning: '减轻',
        examMeaning: '缓解；削弱（风险/冲击）',
        collocation: 'mitigate cyclic shock'
      },
      {
        word: 'catalyst',
        familiarMeaning: '催化剂',
        examMeaning: '推动变革的契机/促成因素',
        collocation: 'act as a catalyst'
      },
      {
        word: 'paradigm',
        familiarMeaning: '范例',
        examMeaning: '范式；主流模式',
        collocation: 'shift the design paradigm'
      },
      {
        word: 'incentive',
        familiarMeaning: '激励',
        examMeaning: '经济动因；诱因',
        collocation: 'strong financial incentive'
      }
    ],
    paragraphs: [
      'High-speed manufacturing lines routinely endure volatile torque loads that accelerate gear wear and fatigue failure. Traditional remedies relied on oversized flywheels to mitigate cyclic shock, yet adding heavy steel components raised energy bills across entire plants.',
      'Rising electricity costs acted as a powerful catalyst to shift this design paradigm. With a clear financial incentive to trim wasted mass, mechanical engineers now pair lightweight cam profiles with closed-loop sensors that dampen vibration before it reaches critical bearings.'
    ],
    zhTranslation: [
      '高速生产线经常承受剧烈波动的扭矩载荷，加速齿轮磨损与疲劳失效。传统补救措施依赖超大飞轮来缓解周期性冲击，但增加厚重钢制部件推高了整个工厂的能耗账单。',
      '不断攀升的电费成了推动这一设计范式转变的强力催化剂。在削减冗余质量的明确经济动因驱使下，机械工程师如今将轻量化凸轮轮廓与闭环传感器结合，在振动传至关键轴承前就将其衰减。'
    ],
    checkQuestion: {
      stem: 'What triggered the shift away from oversized steel flywheels?',
      options: [
        'Rising energy costs created a financial motive for lighter designs.',
        'Closed-loop sensors eliminated cyclic torque loads completely.',
        'Traditional flywheels failed to slow down gear fatigue.'
      ],
      correctIndex: 0,
      explanation: '第二段指出 Rising electricity costs acted as a catalyst... financial incentive to trim wasted mass，精准对应选项 A。'
    }
  }
]);

function stemVariants(baseWord) {
  const w = String(baseWord || '').trim().toLowerCase();
  if (!w) return [];
  const set = new Set([w, `${w}s`, `${w}es`, `${w}ed`, `${w}ing`, `${w}d`]);
  if (w.endsWith('y') && w.length > 2) {
    set.add(`${w.slice(0, -1)}ies`);
    set.add(`${w.slice(0, -1)}ied`);
  }
  if (w.endsWith('e') && w.length > 2) {
    set.add(`${w.slice(0, -1)}ing`);
    set.add(`${w}d`);
  }
  // Double final consonant for common short CVC verbs (e.g. crop -> cropped / cropping)
  if (/^[a-z]*[aeiou][bcdfghlmnprstvz]$/.test(w)) {
    const last = w[w.length - 1];
    set.add(`${w}${last}ed`);
    set.add(`${w}${last}ing`);
  }
  return Array.from(set);
}

/**
 * Tokenize an English paragraph into interactive runs, matching passage targets and user vocab
 * across regular inflections (plural / past / participle).
 */
export function tokenizePassageParagraph(paragraph, targetWords = [], userVocabCards = []) {
  const targetLookup = new Map();
  for (const tw of targetWords) {
    for (const v of stemVariants(tw.word)) {
      if (!targetLookup.has(v)) targetLookup.set(v, tw);
    }
  }

  const userLookup = new Map();
  for (const uv of userVocabCards) {
    for (const v of stemVariants(uv.word)) {
      if (!userLookup.has(v)) userLookup.set(v, uv);
    }
  }

  const regex = /([A-Za-z]+(?:-[A-Za-z]+)?|[^A-Za-z]+)/g;
  const tokens = [];
  let match;
  while ((match = regex.exec(String(paragraph || ''))) !== null) {
    const text = match[0];
    const isWord = /^[A-Za-z]/.test(text);
    const normalized = isWord ? text.toLowerCase() : '';
    tokens.push({
      text,
      isWord,
      normalized,
      target: isWord ? targetLookup.get(normalized) ?? null : null,
      userCard: isWord ? userLookup.get(normalized) ?? null : null
    });
  }
  return tokens;
}

/**
 * Extract the exact sentence enclosing a word inside a paragraph so saving a new word
 * automatically captures its authentic reading context.
 */
export function extractSentenceForWord(paragraph, word) {
  const clean = String(paragraph || '').trim();
  if (!clean) return '';
  const sentences = clean.split(/(?<=[.!?])\s+/);
  const lower = String(word || '').trim().toLowerCase();
  const hit = sentences.find((s) => s.toLowerCase().includes(lower));
  return (hit || sentences[0] || clean).trim();
}

/**
 * Build a strictly ¥0 Web AI Prompt that turns today's due/forgot words into a fresh
 * Kaoyan English-1 style micro-passage (returns parseable JSON for 1-click import).
 */
export function buildAiPassageGeneratorPrompt(words = [], topicHint = '科技政策 / 商业伦理 / 认知科学') {
  const cleanList = words
    .map((w) => (typeof w === 'string' ? w.trim() : `${w.word}（考义：${w.examMeaning || ''}）`))
    .filter(Boolean)
    .slice(0, 10);

  const wordSection =
    cleanList.length > 0
      ? cleanList.join('、')
      : 'address（解决）、blanket（一刀切的）、reserve（保留意见）、yield（产出/让步）、practice（行业惯例）、fuel（加剧）';

  return [
    '你是一位资深考研英语一阅读命题专家。请用下方目标词汇写一篇 130–160 词的《经济学人》/考研英语一真题风格短文（题材：' +
      topicHint +
      '），让我通过真实学术语境自然记住这些词的考研高频义：',
    '',
    `【必须自然嵌入的目标词】：${wordSection}`,
    '',
    '【输出格式要求】请直接输出单个 JSON 代码块（不要额外废话），结构如下：',
    '```json',
    '{',
    '  "title": "English Title",',
    '  "zhTitle": "中文标题",',
    '  "topic": "题材标签",',
    '  "targetWords": [',
    '    { "word": "原形词", "familiarMeaning": "常见义", "examMeaning": "本文考研考义", "collocation": "文中短语搭配" }',
    '  ],',
    '  "paragraphs": ["Paragraph 1...", "Paragraph 2..."],',
    '  "zhTranslation": ["第一段精准中文译文...", "第二段精准中文译文..."],',
    '  "checkQuestion": {',
    '    "stem": "1道同义改写理解题题干",',
    '    "options": ["选项A", "选项B", "选项C"],',
    '    "correctIndex": 0,',
    '    "explanation": "一句话解析"',
    '  }',
    '}',
    '```'
  ].join('\n');
}

/**
 * Parse either a Web-AI JSON passage OR a raw pasted English article (Economist / past paper)
 * and automatically attach target-word annotations from known tricky words & user vocab.
 */
export function parseImportedVocabPassage(rawInput, knownVocabList = ENGLISH1_TRICKY_VOCAB) {
  const text = String(rawInput || '').trim();
  if (!text) return { ok: false, error: '请粘贴 AI 生成的 JSON 或任意英文真题短文' };

  // 1. Try fenced or raw JSON first
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const candidate = fenced ? fenced[1].trim() : text;
  if (candidate.startsWith('{')) {
    try {
      const parsed = JSON.parse(candidate);
      const paragraphs = Array.isArray(parsed.paragraphs)
        ? parsed.paragraphs.map((p) => String(p || '').trim()).filter(Boolean)
        : typeof parsed.body === 'string'
        ? parsed.body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
        : [];
      if (paragraphs.length === 0) {
        return { ok: false, error: 'JSON 中缺少 paragraphs 英文段落' };
      }
      const rawTargets = Array.isArray(parsed.targetWords) ? parsed.targetWords : [];
      const targetWords = rawTargets
        .map((tw) => ({
          word: String(tw.word || '').trim(),
          familiarMeaning: String(tw.familiarMeaning || '').trim() || '常见义',
          examMeaning: String(tw.examMeaning || '').trim() || '语境核心义',
          collocation: String(tw.collocation || '').trim()
        }))
        .filter((tw) => tw.word.length > 0);

      const passage = {
        id: `vp-custom-${Date.now()}`,
        title: String(parsed.title || 'Custom Kaoyan Passage').trim(),
        zhTitle: String(parsed.zhTitle || '自定义语境精读').trim(),
        topic: String(parsed.topic || '自定义短文').trim(),
        estimatedMinutes: Math.max(3, Math.round(paragraphs.join(' ').split(/\s+/).length / 35)),
        targetWords:
          targetWords.length > 0
            ? targetWords
            : autoMatchKnownVocab(paragraphs.join(' '), knownVocabList),
        paragraphs,
        zhTranslation: Array.isArray(parsed.zhTranslation)
          ? parsed.zhTranslation.map((z) => String(z || '').trim()).filter(Boolean)
          : [],
        checkQuestion:
          parsed.checkQuestion &&
          parsed.checkQuestion.stem &&
          Array.isArray(parsed.checkQuestion.options) &&
          parsed.checkQuestion.options.length >= 2
            ? {
                stem: String(parsed.checkQuestion.stem),
                options: parsed.checkQuestion.options.map((o) => String(o)),
                correctIndex: Number(parsed.checkQuestion.correctIndex) || 0,
                explanation: String(parsed.checkQuestion.explanation || '')
              }
            : null,
        isCustom: true
      };
      return { ok: true, passage };
    } catch {
      // fall through to plain text parser if user pasted malformed JSON or plain text starting with {
    }
  }

  // 2. Plain English article paste (e.g. Economist / past Kaoyan paper)
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (blocks.length === 0) return { ok: false, error: '内容为空' };

  const looksLikeTitle = blocks.length > 1 && blocks[0].length <= 90 && !/[.!?]$/.test(blocks[0]);
  const title = looksLikeTitle ? blocks[0] : '真题/外刊语境精读';
  const paragraphs = looksLikeTitle ? blocks.slice(1) : blocks;
  const matchedTargets = autoMatchKnownVocab(paragraphs.join(' '), knownVocabList);

  return {
    ok: true,
    passage: {
      id: `vp-custom-${Date.now()}`,
      title,
      zhTitle: '外刊 / 真题精读',
      topic: '导入短文',
      estimatedMinutes: Math.max(3, Math.round(paragraphs.join(' ').split(/\s+/).length / 35)),
      targetWords: matchedTargets,
      paragraphs,
      zhTranslation: [],
      checkQuestion: null,
      isCustom: true
    }
  };
}

function autoMatchKnownVocab(fullText, knownVocabList) {
  const lower = String(fullText || '').toLowerCase();
  const hits = [];
  const seen = new Set();
  for (const item of knownVocabList || []) {
    const base = String(item.word || '').trim().toLowerCase();
    if (!base || seen.has(base)) continue;
    const matched = stemVariants(base).some((v) => new RegExp(`\\b${v}\\b`, 'i').test(lower));
    if (matched) {
      seen.add(base);
      hits.push({
        word: item.word,
        familiarMeaning: item.familiarMeaning || '',
        examMeaning: item.examMeaning || '',
        collocation: ''
      });
    }
  }
  return hits;
}
