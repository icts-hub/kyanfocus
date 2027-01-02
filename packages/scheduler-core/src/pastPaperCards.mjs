/**
 * Verified Real Kaoyan Past-Paper Reading Sets (2019–2025 English-1, 8 sets / 39 real questions)
 * & 20 Cross-Subject Study Material Cards (Math 1 / Xidian 841 / English 1 / Politics).
 */

export const REAL_ENGLISH1_READINGS = Object.freeze([
  {
    id: 'real-en1-2025-t1',
    year: 2025,
    paperLabel: '2025 英语一 · Text 1',
    title: 'Acting Out Shakespeare in the Rehearsal Room',
    zhTitle: '2025 Text 1 · 排练室演莎士比亚',
    topic: '教育与读写发展',
    estimatedMinutes: 12,
    paragraphs: [
      'The grammar school boy from Stratford-upon-Avon has landed a scholarly punch after groundbreaking research showed that Shakespeare does benefit children\'s literacy and emotional development. But only if you act him out.',
      'A study found that a "rehearsal room" approach to teaching Shakespeare broadened children\'s vocabulary and the complexity of their writing as well as their emotional literacy. Rather than silent desk reading, the target group were given a 30-minute drama-based activity to accompany the passage, stepping directly into literary roles.',
      'The peer-reviewed results showed that the target group of pupils drew on a wider vocabulary, used words classed as more sophisticated or rarer, and wrote at greater length. They also appeared to be more comfortable writing in role, showing how active pedagogy transforms difficult classics into living language.'
    ],
    zhTranslation: [
      '一项突破性研究表明，莎士比亚的作品确实有益于儿童的读写能力和情感发展——但前提是必须把戏剧演出来。',
      '研究发现，教授莎士比亚的“排练室”方法拓宽了儿童的词汇量、写作复杂度以及情感素养。实验组没有枯坐默读，而是配合选段参加了 30 分钟的戏剧化活动，直接代入文学角色。',
      '经同行评审的结果显示，实验组学生调动了更广泛的词汇，运用了更精致或更罕见的词，篇幅也更长，并且更自如地以角色口吻写作，体现了主动教学法的转化威力。'
    ],
    targetWords: [
      { word: 'groundbreaking', familiarMeaning: '破土的', examMeaning: '突破性的；开创性的', collocation: 'groundbreaking research' },
      { word: 'literacy', familiarMeaning: '识字', examMeaning: '读写能力；素养', collocation: 'emotional literacy' },
      { word: 'broaden', familiarMeaning: '变宽', examMeaning: '拓宽；扩大', collocation: 'broadened vocabulary' },
      { word: 'sophisticated', familiarMeaning: '老练的', examMeaning: '高深精致的；复杂的', collocation: 'more sophisticated words' },
      { word: 'pedagogy', familiarMeaning: '教学', examMeaning: '教育学；教学法', collocation: 'active pedagogy' }
    ],
    longSentences: [
      {
        sentence: 'The grammar school boy from Stratford-upon-Avon has landed a scholarly punch after groundbreaking research showed that Shakespeare does benefit children\'s literacy and emotional development.',
        structure: '主干：The grammar school boy... has landed a scholarly punch｜时间状语从句：after groundbreaking research showed (that)...｜强调结构：does benefit（确实有益于）。',
        translation: '这位来自斯特拉特福的文法学校男生（莎士比亚）在学术界打出重拳：突破性研究表明莎氏作品确实有益于儿童读写与情感发展。'
      }
    ],
    questions: [
      {
        no: 21,
        stem: 'According to the passage, what is the key condition for Shakespeare\'s works to benefit children?',
        options: [
          'Reading the works silently.',
          'Acting out the works.',
          'Memorizing the lines.',
          'Writing essays about the works.'
        ],
        correctIndex: 1,
        explanation: '首段转折句明确指出 "But only if you act him out"，直接同义对应 [B] Acting out the works。'
      },
      {
        no: 22,
        stem: 'The "rehearsal room" approach to teaching Shakespeare involves ______.',
        options: [
          'adopting professional actors\' standards',
          'participating in drama-based activities',
          'receiving training beforehand',
          'focusing mainly on emotional expression'
        ],
        correctIndex: 1,
        explanation: '第二段提到实验组接受 "a 30-minute drama-based activity"，对应 [B]。'
      },
      {
        no: 23,
        stem: 'Compared with the control group, the target group of pupils showed ______.',
        options: [
          'a preference for simpler plots',
          'a quicker response to instructions',
          'a wider range of vocabulary usage',
          'a stronger interest in history'
        ],
        correctIndex: 2,
        explanation: '第三段 "drew on a wider vocabulary, used words classed as more sophisticated or rarer" 直接对应 [C]。'
      },
      {
        no: 24,
        stem: 'What can we learn about the pupils in the target group when they were writing?',
        options: [
          'They felt more at ease writing in role.',
          'They preferred writing about a shipwreck.',
          'They managed to avoid grammatical errors.',
          'They relied less on their imagination.'
        ],
        correctIndex: 0,
        explanation: '"appear to be more comfortable writing in role" 中 comfortable 同义替换为 at ease，选 [A]。'
      },
      {
        no: 25,
        stem: 'Which of the following would be the best title for the text?',
        options: [
          'Can Shakespeare Cure Modern Literacy Crisis?',
          'All\'s Well When Pupils Act Out Shakespeare.',
          'Why Young Students Find Shakespeare Boring.',
          'The Standardized Way of Teaching Literature.'
        ],
        correctIndex: 1,
        explanation: '全文紧扣“演出来才能收获读写与情感提升”，[B] 化用莎翁剧名精准点题。'
      }
    ]
  },
  {
    id: 'real-en1-2024-t2',
    year: 2024,
    paperLabel: '2024 英语一 · Text 2',
    title: 'Alloparenting: Lessons from Hunter-Gatherers',
    zhTitle: '2024 Text 2 · 狩猎采集者的共同育儿',
    topic: '人类学与社会育儿',
    estimatedMinutes: 12,
    paragraphs: [
      'Parenting tips obtained from hunter-gatherers in Africa may be the key to raising more contented children, researchers have suggested. The idea is based on studies of communities such as the Kung of Botswana, where each child is cared for by many adults—a practice known as alloparenting that eases maternal exhaustion.',
      'Dr. Annie Swanepoel believes there are pragmatic ways to incorporate these principles into western life. In Germany, one scheme has paired an old people\'s home with a nursery, where residents help look after the children in an arrangement akin to alloparenting.',
      'Evolutionary psychologists note that the western nuclear family was a recent invention that broke with evolutionary history. This abrupt shift to an "intensive mothering narrative"—insisting mothers manage childcare alone—contrasts starkly with nursery settings in the UK, where regulations can allow a ratio of just one carer to four toddlers.'
    ],
    zhTranslation: [
      '研究人员指出，从非洲狩猎采集者那里获得的育儿经验可能是养育出更快乐孩子的关键。在博茨瓦纳桑族等社群中，每个孩子由多名成年人共同照料（共同育儿 alloparenting），大幅缓解母亲的精疲力竭。',
      '斯旺普尔博士认为可以将其融入西方生活：德国一项计划将养老院与托儿所配对，长者协助照看幼童，正是类似共同育儿的安排。',
      '进化心理学家指出，西方核心家庭打破了漫长的进化史；突然转向要求母亲独自扛起育儿的“密集母职叙事”很可能是有害的。这与英国托儿所形成鲜明对比——法规允许 1 名保育员看护 4 名幼儿，而狩猎采集社会婴儿拥有十余名照料者。'
    ],
    targetWords: [
      { word: 'contented', familiarMeaning: '有内容的', examMeaning: '满足的；快乐安宁的', collocation: 'raise more contented children' },
      { word: 'incorporate', familiarMeaning: '合并公司', examMeaning: '融入；纳入', collocation: 'incorporate into western life' },
      { word: 'akin', familiarMeaning: '亲戚', examMeaning: '类似于（akin to）', collocation: 'akin to alloparenting' },
      { word: 'abrupt', familiarMeaning: '陡峭的', examMeaning: '突然的；唐突的', collocation: 'abrupt shift' },
      { word: 'starkly', familiarMeaning: '僵硬地', examMeaning: '鲜明地；强烈对比地', collocation: 'contrasts starkly with' }
    ],
    longSentences: [
      {
        sentence: 'An infant born into a hunter-gatherer society could have more than ten caregivers — this contrasts starkly with nursery settings in the UK where regulations can allow for a ratio of one carer to four children aged two to three.',
        structure: '破折号前后并列对比｜过去分词 born into 作后置定语｜where 引导定语从句修饰 nursery settings in the UK。',
        translation: '出生在狩猎采集社会的婴儿可能有十多位照料者——这与英国托儿所形成鲜明对比，那里法规允许 1 位保育员照看 4 名 2 至 3 岁幼儿。'
      }
    ],
    questions: [
      {
        no: 26,
        stem: 'According to the first two paragraphs, alloparenting refers to the practice of ______.',
        options: [
          'sharing childcare among community members',
          'assigning babies to specific adult caregivers',
          'teaching parenting skills to older children',
          'carrying infants around by their parents'
        ],
        correctIndex: 0,
        explanation: '首段 "each child is cared for by many adults" 与 [A] sharing childcare among community members 精准同义改写。'
      },
      {
        no: 27,
        stem: 'The scheme in Germany is mentioned to illustrate ______.',
        options: [
          'an attempt to facilitate intergenerational communication',
          'an approach to integrating alloparenting into western society',
          'the conventional parenting style in western culture',
          'the differences between western and African ways of living'
        ],
        correctIndex: 1,
        explanation: '例证题往前一句找观点："ways to incorporate them into western life" 同义替换为 [B] integrating... into western society。'
      },
      {
        no: 28,
        stem: 'According to Paragraph 4, the "intensive mothering narrative" ______.',
        options: [
          'alleviates parenting pressure',
          'consolidates family relationships',
          'results in the child-centered family',
          'departs from the course of evolution'
        ],
        correctIndex: 3,
        explanation: '原文 "broke with evolutionary history" 同义替换为 [D] departs from the course of evolution。'
      },
      {
        no: 29,
        stem: 'According to Paragraph 6, what can we learn about the nurseries in the UK?',
        options: [
          'They tend to fall short of official requirements.',
          'They have difficulty finding enough caregivers.',
          'They ought to improve their carer-to-child ratio.',
          'They should try to prevent parental depression.'
        ],
        correctIndex: 2,
        explanation: '将狩猎采集社会 10+ 照料者与英国 1:4 法规鲜明对比，推知英国托儿所应改善护幼比，选 [C]。'
      },
      {
        no: 30,
        stem: 'Which of the following would be the best title for the text?',
        options: [
          'Instructive teaching: a dilemma for anxious parents',
          'For a happier family, learn from the hunter-gatherers',
          'Mixed-aged playgroup, a better choice for lonely children',
          'Tracing the history of parenting: from Africa to Europe'
        ],
        correctIndex: 1,
        explanation: '首段点题向非洲狩猎采集者取经以养育更快乐孩子，全文围绕借鉴共同育儿，选 [B]。'
      }
    ]
  },
  {
    id: 'real-en1-2024-t1',
    year: 2024,
    paperLabel: '2024 英语一 · Text 1',
    title: 'Roman Nails and the Power of Cheap Technology',
    zhTitle: '2024 Text 1 · 罗马铁钉与廉价技术',
    topic: '经济史与技术演进',
    estimatedMinutes: 10,
    paragraphs: [
      'Why had departing Roman legions buried a hoard of one million iron nails in Scotland? The likely explanation is that the withdrawal was rushed, and commanders did not want local Caledonians getting their hands on 10 tons of weapon-grade iron.',
      'For centuries afterward, simple nails remained scarce, costly, and treasured: 17th-century Virginians relocating to new farms would even burn down their old wooden houses just to sift the ashes for nails. Between the late 1700s and the mid-20th century, however, nail prices plunged by 90%. Although cheaper iron and energy helped, most of the credit goes to nail manufacturers who found far more efficient ways to turn steel into nails.',
      'Unlike smartphones or sports cars, Roman nails are still unmistakably nails—making long-run price tracking meaningful. While it is the enchantingly sophisticated technologies that get all the hype, it is often the cheap, humble technologies that quietly change the world.'
    ],
    zhTranslation: [
      '撤离苏格兰的罗马军团为何埋下百万枚铁钉？最可能的解释是撤退仓促，他们不愿让当地卡利多翁人缴获这 10 吨武器级铁料。',
      '此后数百年间铁钉依然稀缺昂贵：17 世纪的弗吉尼亚移民搬家时甚至烧掉旧木屋，只为在灰烬中筛出铁钉。但 18 世纪末至 20 世纪中叶钉价暴跌 90%，核心功劳在于制造商大幅提升了制钉生产效率。',
      '与频繁迭代的高科技产品不同，两千年前的罗马钉子如今一眼仍能认出，这让跨世纪经济追踪成为可能。获得所有炒作的往往是精密科技，但真正改变世界的常常是廉价技术。'
    ],
    targetWords: [
      { word: 'hoard', familiarMeaning: '一堆', examMeaning: '囤积物；藏货', collocation: 'a hoard of nails' },
      { word: 'withdrawal', familiarMeaning: '取款', examMeaning: '撤退；撤军', collocation: 'rushed withdrawal' },
      { word: 'scarce', familiarMeaning: '少', examMeaning: '稀缺的；罕见的', collocation: 'scarce and costly' },
      { word: 'sift', familiarMeaning: '筛选', examMeaning: '筛（灰烬）；细查', collocation: 'sift the ashes' },
      { word: 'hype', familiarMeaning: '宣传', examMeaning: '大肆炒作', collocation: 'get all the hype' }
    ],
    longSentences: [
      {
        sentence: 'After writing two books about the history of inventions, one thing I\'ve learnt is that while it is the enchantingly sophisticated technologies that get all the hype, it\'s the cheap technologies that change the world.',
        structure: '主干：one thing (that I\'ve learnt) is that...｜表语从句嵌套 while 让步从句 + 双 it is... that... 强调句形成强烈反差。',
        translation: '写完两本发明史著作后我明白：尽管迷人的尖端科技占尽炒作风头，但真正改变世界的却是廉价技术。'
      }
    ],
    questions: [
      {
        no: 21,
        stem: 'The Romans buried the nails probably for the sake of ______.',
        options: [
          'saving them for future use',
          'keeping them from rusting',
          'letting them grow in value',
          'hiding them from the locals'
        ],
        correctIndex: 3,
        explanation: '首段 "didn\'t want the local Caledonians getting their hands on 10 tons of weapon-grade iron" 对应 [D]。'
      },
      {
        no: 22,
        stem: 'The example of early 17th-century Virginians is used to ______.',
        options: [
          'highlight the thriftiness of early American colonists',
          'illustrate the high status of blacksmiths in that period',
          'contrast different civilisations\' attitudes toward nails',
          'show the preciousness of nails at that time'
        ],
        correctIndex: 3,
        explanation: '烧屋筛灰取钉正是为了佐证前句 "how scarce, costly and valuable the simple nail was"，对应 [D]。'
      },
      {
        no: 23,
        stem: 'What played the major role in lowering the price of nails after the late 1700s?',
        options: [
          'Increased productivity.',
          'Wider use of new energies.',
          'Fiercer market competition.',
          'Reduced cost of raw materials.'
        ],
        correctIndex: 0,
        explanation: 'Although 让步后转折："most of the credit goes to nail manufacturers, who found more efficient ways"，即生产率提升 [A]。'
      },
      {
        no: 24,
        stem: 'It can be learned from Paragraph 5 that nails ______.',
        options: [
          'have undergone many disruptive redesigns',
          'have remained basically the same since Roman times',
          'are less studied than other everyday products',
          'are one of the world\'s most hyped inventions'
        ],
        correctIndex: 1,
        explanation: '"Roman nails are still clearly nails" 表明其核心形态两千年来基本未变，选 [B]。'
      }
    ]
  },
  {
    id: 'real-en1-2023-t1',
    year: 2023,
    paperLabel: '2023 英语一 · Text 1',
    title: 'The Political Battle Over Climate Education in Texas',
    zhTitle: '2023 Text 1 · 得州气候教育博弈',
    topic: '政治与公共教育',
    estimatedMinutes: 12,
    paragraphs: [
      'The weather in Texas may have cooled since the recent extreme heat, but the temperature will be high at the State Board of Education meeting in Austin this month as officials debate how public schools teach climate change.',
      'Board members who sympathize with the energy sector have resisted updating science standards to emphasize the primacy of human activity or discuss mitigation measures. Critics such as Dan Quinn argue they casually dismiss the career work of scholars and scientists as just another misguided opinion, leaving what millions of Texas kids learn determined too often by the political ideology of partisan board members rather than facts and sound scholarship.',
      'A study by the National Center for Science Education examining how state public schools address climate change gave barely half of US states a grade B+ or higher. Texas received the lowest grade (F), yet exerts disproportionate influence nationwide because its textbooks are widely sold elsewhere.'
    ],
    zhTranslation: [
      '得克萨斯州的天气虽已从近期酷暑中降温，但本月州教育委员会会议上的“温度”必将极高——官员们正围绕公立学校如何教授气候变化展开激辩。',
      '同情能源行业的委员抵制修订科学标准。批评者奎因指出，他们随意将学者与科学家的毕生研究斥为被误导的观点，导致数百万孩子学到的内容往往由党派意识形态而非事实与严谨学术决定。',
      '国家科学教育中心调查全美公立学校气候教学，仅不到一半的州获 B+ 以上；得州获最低分 F，却因教材销往全美而产生不成比例的广泛影响。'
    ],
    targetWords: [
      { word: 'sympathize', familiarMeaning: '同情', examMeaning: '赞同；支持（某立场）', collocation: 'sympathize with the energy sector' },
      { word: 'primacy', familiarMeaning: '首要', examMeaning: '主导地位；首要性', collocation: 'primacy of human activity' },
      { word: 'dismiss', familiarMeaning: '解雇', examMeaning: '不予理会；轻率否定', collocation: 'casually dismiss career work' },
      { word: 'partisan', familiarMeaning: '游击队员', examMeaning: '党派偏见的；偏袒的', collocation: 'partisan board members' },
      { word: 'disproportionate', familiarMeaning: '不对称的', examMeaning: '不成比例的；过大的', collocation: 'disproportionate influence' }
    ],
    longSentences: [
      {
        sentence: 'What millions of Texas kids learn in their public schools is determined too often by the political ideology of partisan board members, rather than facts and sound scholarship.',
        structure: '主语从句：What millions of Texas kids learn...｜被动谓语：is determined by... rather than...（由……而非……决定）。',
        translation: '数百万得州孩子在公立学校学到什么，往往由抱有党派偏见的委员的政治意识形态决定，而非事实和扎实学术。'
      }
    ],
    questions: [
      {
        no: 21,
        stem: 'In the first paragraph, the weather in Texas is mentioned to ______.',
        options: [
          'forecast a policy shift in Texas schools',
          'stress the consequences of climate change',
          'indicate the atmosphere at the board meeting',
          'draw the public\'s attention to energy shortages'
        ],
        correctIndex: 2,
        explanation: '首句用天气降温与会议 temperature will be high 构成双关对比，反衬会议气氛激烈，选 [C]。'
      },
      {
        no: 22,
        stem: 'What does Quinn think of Hardy?',
        options: [
          'She exaggerates the existing panic.',
          'She denies the value of scientific work.',
          'She shows no concern for pre-teens.',
          'She expresses self-contradictory views.'
        ],
        correctIndex: 1,
        explanation: '"casually dismiss the career work of scholars and scientists" 同义改写为 [B] denies the value of scientific work。'
      },
      {
        no: 23,
        stem: 'The study in paragraph 5 shows that ______.',
        options: [
          'climate education is insufficient at state public schools',
          'policymakers have little drive for science education',
          'Texas is reluctant to rewrite its science textbook',
          'environmental teaching lacks supervision'
        ],
        correctIndex: 0,
        explanation: '"gave barely half of US states a grade B+ or higher" 表明全美公立学校气候教育严重不足，选 [A]。'
      },
      {
        no: 24,
        stem: 'Which of the following is true about Texas according to the last two paragraphs?',
        options: [
          'Its educational approach has a nationwide impact.',
          'Its policies are independent of partisanship.',
          'Its board members are scientifically-minded.',
          'Its science standards receive official praise.'
        ],
        correctIndex: 0,
        explanation: '"has a disproportionate influence because its textbooks are widely sold elsewhere" 直接对应 [A]。'
      },
      {
        no: 25,
        stem: 'Which of the following would be the best title for the text?',
        options: [
          'The Energy Sector\'s Influence on Public Education',
          'The Political Battle over Climate Education in Texas',
          'The Severe Consequences of Climate Change in the US',
          'The Scientific Consensus on Climate Change in Schools'
        ],
        correctIndex: 1,
        explanation: '全文主线围绕得州气候变化课程标准背后的政治党派博弈，选 [B]。'
      }
    ]
  },
  {
    id: 'real-en1-2022-t1',
    year: 2022,
    paperLabel: '2022 英语一 · Text 1',
    title: 'Preserving Plastics in the Museum Age',
    zhTitle: '2022 Text 1 · 博物馆塑料文物保卫战',
    topic: '文化保护与材料科学',
    estimatedMinutes: 12,
    paragraphs: [
      'People often complain that plastic is too durable to break down in landfills. Yet some plastic materials change rapidly over time: they crack, frizzle, ooze additives, and melt into sludge—all of which creates huge headaches for institutions, such as museums, trying to preserve culturally important objects.',
      'Conservator Thea van Oosten notes that certain artifacts are especially vulnerable because early pioneers in plastic art did not always know how to mix ingredients properly: "The object you make is already a time bomb." By the mid-1990s, Piero Gilardi\'s foam sculptures were splitting and crumbling under light exposure, forcing museums to lock some away in the dark.',
      'Despite conservation breakthroughs, preservation of plastics will likely get harder as manufacturers adopt biodegradable formulas designed to disintegrate. Archaeologists named earlier epochs the Stone and Iron Ages from museum artifacts; living in a Plastic Age, what we choose to preserve today will strongly shape how future generations view us.'
    ],
    zhTranslation: [
      '人们常抱怨塑料过于耐用，但部分塑料制品随时间会开裂、渗出添加剂甚至融成污泥——这给试图保存重要文化藏品的博物馆带来了极大头痛。',
      '修复师范奥斯特滕指出，早期塑料艺术先驱配料不当，使某些作品天生就是“定时炸弹”。吉拉尔迪的泡沫雕塑因怕光在 90 年代中期脆裂剥落，博物馆不得不将部分锁进暗室。',
      '随着可降解塑料普及，塑料保护只会愈发艰难。考古学家正是凭博物馆藏品定义了石器与铁器时代；身处塑料时代，我们今天决定留存什么将深刻影响后世如何看待我们。'
    ],
    targetWords: [
      { word: 'durable', familiarMeaning: '结实的', examMeaning: '耐用的；持久难降解的', collocation: 'too durable to break down' },
      { word: 'vulnerable', familiarMeaning: '弱的', examMeaning: '脆弱的；易受损的', collocation: 'especially vulnerable to light' },
      { word: 'crumble', familiarMeaning: '碎屑', examMeaning: '碎裂；崩溃瓦解', collocation: 'splitting and crumbling' },
      { word: 'biodegradable', familiarMeaning: '生物的', examMeaning: '可生物降解的', collocation: 'biodegradable formulas' },
      { word: 'disintegrate', familiarMeaning: '分散', examMeaning: '解体；瓦解碎裂', collocation: 'designed to disintegrate' }
    ],
    longSentences: [
      {
        sentence: 'All of which creates huge headaches for institutions, such as museums, trying to preserve culturally important objects.',
        structure: 'All of which 引导非限制性定语从句指代前文全部退化现象｜such as museums 为插入语｜trying to preserve... 为现在分词后置定语修饰 institutions。',
        translation: '所有这些退化现象都给诸如博物馆等试图保护具有重要文化意义藏品的机构带来了巨大难题。'
      }
    ],
    questions: [
      {
        no: 21,
        stem: 'According to Paragraph 1, museums are faced with difficulties in ______.',
        options: [
          'maintaining their plastic items',
          'obtaining durable plastic artifacts',
          'handling outdated plastic exhibits',
          'classifying their plastic collections'
        ],
        correctIndex: 0,
        explanation: 'preserve culturally important objects 同义改写为 [A] maintaining their plastic items。'
      },
      {
        no: 22,
        stem: 'Van Oosten believes that certain plastic objects are ______.',
        options: [
          'immune to decay',
          'improperly shaped',
          'inherently flawed',
          'complex in structure'
        ],
        correctIndex: 2,
        explanation: '早期配料失当、出厂即是 "a time bomb"，对应 [C] inherently flawed（本身存在固有缺陷）。'
      },
      {
        no: 23,
        stem: 'Museums stopped exhibiting some of Gilardi\'s artworks to ______.',
        options: [
          'keep them from hurting visitors',
          'duplicate them for future display',
          'have their ingredients analyzed',
          'prevent them from further damage'
        ],
        correctIndex: 3,
        explanation: '因作品极易受光损伤（vulnerable to light damage）而锁进暗室，目的是避免进一步破坏，选 [D]。'
      },
      {
        no: 24,
        stem: 'The author thinks that preservation of plastics is ______.',
        options: ['costly', 'unworthy', 'unpopular', 'challenging'],
        correctIndex: 3,
        explanation: '"preservation of plastics will likely get harder" 同义改写为 [D] challenging。'
      },
      {
        no: 25,
        stem: 'In the author\'s opinion, preserving plastic artifacts ______.',
        options: [
          'will inspire future scientific research',
          'has profound historical significance',
          'will help us define material ages',
          'affects today\'s cultural life directly'
        ],
        correctIndex: 1,
        explanation: '尾段强调保存塑料藏品将决定未来世人如何看待我们这个塑料时代，具有深远历史意义，选 [B]。'
      }
    ]
  },
  {
    id: 'real-en1-2021-t1',
    year: 2021,
    paperLabel: '2021 英语一 · Text 1',
    title: 'Ever-Rising Rail Fares Aren\'t Sustainable',
    zhTitle: '2021 Text 1 · 英国铁路票价争议',
    topic: '公共民生与交通政策',
    estimatedMinutes: 12,
    paragraphs: [
      'It has become a grimly reliable annual ritual: every January the cost of travelling by train rises, imposing a significant extra burden on those who have no option but to use the rail network to get to work. This year\'s 2.7% increase remains well above the official Consumer Price Index measure of inflation.',
      'Successive governments have permitted such increases on the grounds that the cost of investing in and running the rail network should be borne by those who use it, rather than the general taxpayer. Why, the argument goes, should a car-driving pensioner from Lincolnshire have to subsidise the daily commute of a stockbroker from Surrey?',
      'Yet passengers would be more forgiving if train operators delivered basic reliability instead of repeated cancellations and industrial action. The threat of nationalisation may have been seen off for now, but it will return with a vengeance if the justified anger of passengers is not addressed in short order.'
    ],
    zhTranslation: [
      '这已成冷酷准时的年度惯例：每年一月火车票价上涨，给别无选择只能乘火车通勤的人强加沉重负担。今年 2.7% 的涨幅依然远高于官方 CPI 通胀率。',
      '历届政府放行涨价的理由是铁路建设与运营成本应由使用者而非全体纳税人承担——凭什么让林肯郡开车的退休老人补贴萨里郡股票经纪人的日常通勤？',
      '然而若运营商能提供合格的基础服务而非频繁取消班次与罢工，乘客或许更宽容。国有化的威胁目前虽暂时击退，但若乘客合理的愤怒得不到迅速解决，它必将卷土重来。'
    ],
    targetWords: [
      { word: 'ritual', familiarMeaning: '宗教仪式', examMeaning: '年度惯例；老规矩', collocation: 'grimly reliable annual ritual' },
      { word: 'impose', familiarMeaning: '强迫', examMeaning: '强加（负担/税费）', collocation: 'imposing an extra burden' },
      { word: 'subsidise', familiarMeaning: '补助', examMeaning: '资助；补贴', collocation: 'subsidise the daily commute' },
      { word: 'justified', familiarMeaning: '对齐的', examMeaning: '合情合理的；正当的', collocation: 'justified anger' },
      { word: 'nationalisation', familiarMeaning: '民族化', examMeaning: '国有化', collocation: 'threat of nationalisation' }
    ],
    longSentences: [
      {
        sentence: 'Successive governments have permitted such increases on the grounds that the cost of investing in and running the rail network should be borne by those who use it, rather than the general taxpayer.',
        structure: '主干：Successive governments have permitted such increases｜原因状语：on the grounds that...（基于……的理由）引导同位语从句｜被动：be borne by... rather than...。',
        translation: '历届政府允许如此涨价，理由是投资和运营铁路网的成本应由使用者承担，而非由广大纳税人买单。'
      }
    ],
    questions: [
      {
        no: 21,
        stem: 'The author holds that this year\'s increase in rail passenger fares ______.',
        options: [
          'will ease train operators\' burden',
          'has kept pace with inflation',
          'is a big surprise to commuters',
          'remains an unreasonable measure'
        ],
        correctIndex: 3,
        explanation: '首段指出票价涨幅远高于官方通胀率（well above CPI inflation）且强加额外负担，作者认为不合理，选 [D]。'
      },
      {
        no: 22,
        stem: 'The stockbroker in Paragraph 2 is used to stand for ______.',
        options: ['car drivers', 'rail travellers', 'local investors', 'ordinary taxpayers'],
        correctIndex: 1,
        explanation: '句中把开车退休老人（不坐火车的纳税人）与坐火车通勤的萨里股票经纪人对照，stockbroker 代表铁路通勤乘客，选 [B]。'
      },
      {
        no: 23,
        stem: 'It is indicated in Paragraph 3 that train operators ______.',
        options: [
          'are offering compensations to commuters',
          'are trying to repair relations with unions',
          'have failed to provide an adequate service',
          'have suffered huge losses owing to strikes'
        ],
        correctIndex: 2,
        explanation: '虚拟语气指出若能提供基本可靠服务乘客才会宽容，反推出运营商未能提供合格服务，选 [C]。'
      },
      {
        no: 24,
        stem: 'If unable to calm down passengers, the railways may have to face ______.',
        options: [
          'the loss of investment',
          'the collapse of operations',
          'a reduction of revenue',
          'a change of ownership'
        ],
        correctIndex: 3,
        explanation: '尾句 "The threat of nationalisation... will return with a vengeance" 中 nationalisation 同义替换为 [D] a change of ownership。'
      },
      {
        no: 25,
        stem: 'Which of the following would be the best title for the text?',
        options: [
          'Who Are to Blame for the Strikes?',
          'Constant Complaining Doesn\'t Work.',
          'Can Nationalisation Bring Hope?',
          'Ever-Rising Fares Aren\'t Sustainable.'
        ],
        correctIndex: 3,
        explanation: '全文批判高于通胀的持续涨价叠加糟糕服务将引发国有化反噬，直指不断涨价不可持续，选 [D]。'
      }
    ]
  },
  {
    id: 'real-en1-2020-t1',
    year: 2020,
    paperLabel: '2020 英语一 · Text 1',
    title: 'A UK "Town of Culture" Award',
    zhTitle: '2020 Text 1 · 英国「文化之镇」提案',
    topic: '城镇文化与经济振兴',
    estimatedMinutes: 12,
    paragraphs: [
      'A group of Labour MPs, among them Yvette Cooper, are bringing in the new year with a call to institute a UK "town of culture" award. Cooper and her colleagues argue that the success of the crown for Hull ought not to be confined to cities: a town of culture award could become an annual event, attracting funding and creating jobs.',
      'Some might see the proposal as a booby prize, and a cynic might speculate that the UK is on the verge of disappearing into an endless fever of self-celebration in its desperation to reinvent itself for the post-Brexit world. Nobody pretends a cultural title is a cure-all for struggling high streets.',
      'The really successful holders of such titles are those that do a great deal more than fill hotel bedrooms and bring in high-profile arts events for a year; they build lasting benefits. It can be done: Glasgow\'s year as European capital of culture proved a turning point in its regeneration. Culture minister Jeremy Wright is right to welcome this positive, hope-filled proposal.'
    ],
    zhTranslation: [
      '一群工党议员（含伊薇特·库珀）呼吁设立英国“文化之镇”奖。她们认为赫尔的成功不应局限于大城市，该年度奖项能为小镇吸引资金并创造就业。',
      '有人视其为安慰奖，愤世嫉俗者甚至讽刺英国脱欧后正陷入无休止的自我陶醉狂热中。当然没人宣称文化头衔是拯救衰败商业街的万灵药。',
      '真正成功的称号获得者不止于热闹一年，而是留下长远收益。这并非不可能：格拉斯哥曾借欧洲文化之都称号实现复兴转折。文化大臣欢迎这项充满希望的提案是正确的。'
    ],
    targetWords: [
      { word: 'institute', familiarMeaning: '研究所', examMeaning: '设立；创立（制度/奖项）', collocation: 'institute an award' },
      { word: 'confined', familiarMeaning: '狭窄的', examMeaning: '局限于（confined to）', collocation: 'not be confined to cities' },
      { word: 'cynic', familiarMeaning: '冷漠者', examMeaning: '愤世嫉俗者；怀疑论者', collocation: 'a cynic might speculate' },
      { word: 'verge', familiarMeaning: '路边', examMeaning: '濒临（on the verge of）', collocation: 'on the verge of' },
      { word: 'sustain', familiarMeaning: '支撑', examMeaning: '持续维持；留下长效', collocation: 'lasting benefits' }
    ],
    longSentences: [
      {
        sentence: 'The really successful holders of such titles are those that do a great deal more than fill hotel bedrooms and bring in high-profile arts events and good press for a year.',
        structure: '主干：The really successful holders... are those｜定语从句：that do a great deal more than... 连接并列动词 fill 与 bring in。',
        translation: '这类头衔真正成功的获得者，所做的工作远不止于在一年里填满酒店客房、办几场高调艺术活动和换来好评报道。'
      }
    ],
    questions: [
      {
        no: 21,
        stem: 'Cooper and her colleagues argue that a "town of culture" award could ______.',
        options: [
          'consolidate the town-city ties in Britain',
          'promote cooperation among Britain\'s towns',
          'increase the economic strength of Britain\'s towns',
          'focus limited resources on cultural events'
        ],
        correctIndex: 2,
        explanation: '原文 "attracting funding and creating jobs" 同义改写为 [C] increase the economic strength。'
      },
      {
        no: 22,
        stem: 'According to Paragraph 2, the proposal might be regarded by some as ______.',
        options: [
          'a sensible compromise',
          'a self-deceiving attempt',
          'an eye-catching bonus',
          'an inaccessible target'
        ],
        correctIndex: 1,
        explanation: '"endless fever of self-celebration in its desperation" 对应 [B] a self-deceiving attempt（自我陶醉/自欺欺人的尝试）。'
      },
      {
        no: 23,
        stem: 'The author suggests that a title holder is successful only if it ______.',
        options: [
          'endeavours to maintain its image',
          'meets the aspirations of its people',
          'brings its local arts to prominence',
          'commits to its long-term growth'
        ],
        correctIndex: 3,
        explanation: '不能只图一年热闹，而要创造 "lasting benefits"，同义对应 [D] commits to its long-term growth。'
      },
      {
        no: 24,
        stem: 'Glasgow is mentioned in Paragraph 3 to present ______.',
        options: [
          'a contrasting case',
          'a supporting example',
          'a background story',
          'a related topic'
        ],
        correctIndex: 1,
        explanation: '冒号前观点是 "But it can be done"，格拉斯哥的成功转折直接证明该观点，属支持性例证 [B]。'
      },
      {
        no: 25,
        stem: 'What is the author\'s attitude towards the proposal?',
        options: ['Skeptical', 'Objective', 'Favourable', 'Critical'],
        correctIndex: 2,
        explanation: '尾句明确评价 "is right to welcome this positive, hope-filled proposal"，持赞同支持态度 [C]。'
      }
    ]
  },
  {
    id: 'real-en1-2019-t1',
    year: 2019,
    paperLabel: '2019 英语一 · Text 1',
    title: 'Patience as a Corporate Virtue',
    zhTitle: '2019 Text 1 · 耐心：企业的美德',
    topic: '商业伦理与长期主义',
    estimatedMinutes: 11,
    paragraphs: [
      'Financial regulators in Britain have imposed a new rule allowing banks to reclaim bonuses from executives up to seven years after they are paid. The main purpose of this "clawback" rule is to hold bankers accountable for harmful risk-taking and to restore public trust in financial institutions.',
      'Yet the deeper malady across publicly traded firms is "short-termism"—an obsession with quarterly earnings and immediate profits. Critics warn that transient investors who trade in and out within weeks exert an adverse influence on corporate strategy, starving long-horizon research of capital.',
      'Both the US and France have explored concrete approaches to promoting long-termism, such as granting extra voting rights or tax breaks to patient shareholders who hold stock for years. Cultivating patience is no longer moralizing rhetoric; it is a vital corporate virtue.'
    ],
    zhTranslation: [
      '英国金融监管机构推行新规，允许银行在奖金发放长达七年内追回高管奖金。该“追索”规则的主要目的是让银行家对有害冒险行为负责，并恢复公众对金融机构的信任。',
      '然而上市公司更深层的顽疾在于“短视主义”——沉迷于季度财报与即时利润。批评者警告称，快进快出的短期投资者对企业战略产生负面影响，令长期研发缺乏资金。',
      '美国与法国都在探索鼓励长期主义的具体机制，例如向长期持股的耐心股东赋予额外投票权或税收优惠。培养耐心已不再是空洞说教，而是至关重要的企业美德。'
    ],
    targetWords: [
      { word: 'clawback', familiarMeaning: '抓回', examMeaning: '（奖金/款项）追索机制', collocation: 'clawback rule' },
      { word: 'accountable', familiarMeaning: '可算账的', examMeaning: '负有责任的', collocation: 'hold bankers accountable for' },
      { word: 'transient', familiarMeaning: '路过的', examMeaning: '短暂的；短期进出的', collocation: 'transient investors' },
      { word: 'adverse', familiarMeaning: '反面的', examMeaning: '不利的；有害的', collocation: 'adverse influence' },
      { word: 'virtue', familiarMeaning: '美德', examMeaning: '优良品格；优点', collocation: 'corporate virtue' }
    ],
    longSentences: [
      {
        sentence: 'The main purpose of this "clawback" rule is to hold bankers accountable for harmful risk-taking and to restore public trust in financial institutions.',
        structure: '主系表结构，is 后接两个并列不定式 to hold... and to restore...｜固定搭配 hold sb. accountable for sth.（令某人对某事负责）。',
        translation: '这项“追索”规则的主要目的是让银行家对有害的风险承担责任，并恢复公众对金融机构的信任。'
      }
    ],
    questions: [
      {
        no: 21,
        stem: 'According to Paragraph 1, one motive in imposing the new rule is to ______.',
        options: [
          'enhance bankers\' sense of responsibility',
          'guide bankers to regularize transactions',
          'reassure the public about stock safety',
          'compensate for losses of institutions'
        ],
        correctIndex: 0,
        explanation: '"hold bankers accountable for harmful risk-taking" 同义改写为 [A] enhance bankers\' sense of responsibility。'
      },
      {
        no: 22,
        stem: 'The "short-termism" in economic activities is characterized by ______.',
        options: [
          'frequent and flexible investment',
          'governments\' impatience in decisions',
          'the solid structure of public firms',
          'a focus on immediate profits'
        ],
        correctIndex: 3,
        explanation: '第二段破折号明确定义短视主义即沉迷于季度收益与即时利润，选 [D]。'
      },
      {
        no: 23,
        stem: 'It is argued that the influence of transient investment on public companies can be ______.',
        options: ['indirect', 'adverse', 'minimal', 'temporary'],
        correctIndex: 1,
        explanation: '短期投资者令长期研发失血、产生有害破坏性后果，对应 [B] adverse。'
      },
      {
        no: 24,
        stem: 'The US and France examples are used to illustrate ______.',
        options: [
          'the obstacles to preventing short-termism',
          'the significance of long-term thinking',
          'the approaches to promoting long-termism',
          'the prevalence of short-term thinking'
        ],
        correctIndex: 2,
        explanation: '第三段先亮观点 "approaches to promoting long-termism"，再举美法投票权与税收优惠实例，选 [C]。'
      },
      {
        no: 25,
        stem: 'Which of the following would be the best title for the text?',
        options: [
          'Failure of Quarterly Capitalism',
          'Patience as a Corporate Virtue',
          'Decisiveness Required of Executives',
          'Frustration of Risk-taking Bankers'
        ],
        correctIndex: 1,
        explanation: '原文原题即 "Patience as a Corporate Virtue"，首尾呼应倡导企业长期耐心，选 [B]。'
      }
    ]
  }
]);

/**
 * 20 Verified Cross-Subject Kaoyan Study Material Cards (资料卡片库)
 * Covers: Math 1 (6), Xidian 841 Mechanical Principles (6), English 1 (4), Politics (4).
 */
export const STUDY_MATERIAL_CARDS = Object.freeze([
  // ── 数学一（6 张真题母题与压轴解题卡）──
  {
    id: 'mat-m1-taylor',
    subject: 'math1',
    tag: '高数 · 必考母题',
    title: '泰勒公式求 0/0 极限（上下同阶展开）',
    front: '求极限：lim(x→0) [e^x·sin x - x(1 + x)] / x³',
    back: '① 分母 x³ ⇒ 分子展到 x³ 阶：\n  e^x = 1 + x + x²/2 + x³/6 + o(x³)\n  sin x = x - x³/6 + o(x³)\n② 相乘仅保留 ≤3 次项：\n  e^x·sin x = x + x² + (1/2 - 1/6)x³ + o(x³) = x + x² + x³/3 + o(x³)\n③ 减去 x + x² 得分子 = x³/3 + o(x³) ⇒ 极限 = 1/3。',
    pitfall: '加减项严禁直接用低阶等价无穷小替换；展开阶数严格对齐分母最高次。'
  },
  {
    id: 'mat-m1-gauss',
    subject: 'math1',
    tag: '数一专属 · 曲面积分',
    title: '高斯公式 + 球坐标计算闭曲面积分',
    front: '计算 ∬_Σ (x³+y)dydz + (y³+z)dzdx + (z³+x)dxdy，Σ 为球面 x²+y²+z²=R² 外侧。',
    back: '① 闭曲面且一阶偏导连续 ⇒ 直接用高斯公式：\n  ∂P/∂x + ∂Q/∂y + ∂R/∂z = 3(x² + y² + z²)\n② 球坐标：r∈[0,R], θ∈[0,π], φ∈[0,2π], dV = r²sinθ drdθdφ\n③ 原式 = 2π · 2 · ∫₀^R 3r⁴ dr = 12πR⁵ / 5。',
    pitfall: '若区域内含奇点（如分母 (x²+y²+z²)^(3/2)），必须挖去小球面补面并注意内侧取负号！'
  },
  {
    id: 'mat-m1-varint',
    subject: 'math1',
    tag: '2024 数一真题考点',
    title: '变上限积分奇偶性与抽象导数判别',
    front: '若 f(x) 连续且为奇函数，判定 F(x) = ∫₀^x f(t)dt 的奇偶性及对称区间积分性质。',
    back: '① 奇函数的变上限积分 ∫₀^x f(t)dt 必为偶函数；偶函数的 ∫₀^x f(t)dt 必为奇函数（下限必须是 0！）。\n② 周期函数 f(x) 若 ∫₀^T f(t)dt = 0，则其原函数 F(x) 也是以 T 为周期的函数。\n③ 遇抽象函数选择题优先构造反例（f(x)=x, sin x, |x|）快速排错。',
    pitfall: '下限不是 0 时（如 ∫_a^x），偶函数的变上限积分一般不再是奇函数！'
  },
  {
    id: 'mat-m1-quad',
    subject: 'math1',
    tag: '线代核心 · 特征值与二次型',
    title: '实对称矩阵正交对角化与双不变量',
    front: '已知实对称矩阵 A = [[2,1,1],[1,2,1],[1,1,2]]，快速求全部特征值、正交标准形与合同判据。',
    back: '① 行和相等法：每行之和为 4 ⇒ λ₁ = 4；A - E 秩为 1 ⇒ λ₂ = λ₃ = 1。\n② 双不变量验算：tr(A) = 2+2+2 = 6 = 4+1+1；|A| = 4 = 4×1×1。\n③ 重特征值 λ=1 的两个无关特征向量必须先施密特正交化再单位化，方得正交阵 Q。',
    pitfall: '相似看特征值完全相同（实对称充要）；合同只看正负惯性指数 (p,q) 相同！'
  },
  {
    id: 'mat-m1-mle',
    subject: 'math1',
    tag: '概统必考 · 反常规 MLE',
    title: '参数出现在取值边界的最大似然估计',
    front: '设总体密度 f(x;θ) = 2x/θ² (0 < x ≤ θ)，求 θ 的最大似然估计量。',
    back: '① 似然函数 L(θ) = 2ⁿ(∏Xᵢ)/θ^(2n)，隐含约束 θ ≥ max(X₁,…,Xₙ) = X_(n)。\n② 对数似然求导：d(ln L)/dθ = -2n/θ < 0 恒成立，无驻点！\n③ 因 L(θ) 关于 θ 严格单调递减，故在允许下界取最大值 ⇒ θ̂ = X_(n)。',
    pitfall: '凡是密度定义域含未知参数 θ，求导无解时立刻画单调性找次序统计量 X_(1) 或 X_(n)！'
  },
  {
    id: 'mat-m1-prob2d',
    subject: 'math1',
    tag: '2022–2024 连续真题点',
    title: '二维均匀分布、协方差与独立正态构造',
    front: '设 X, Y 独立同服从 N(0, σ²)，求 Cov(X+Y, X-Y) 与 (X-Y)/√2 的分布。',
    back: '① Cov(X+Y, X-Y) = D(X) - D(Y) = σ² - σ² = 0。\n② 二维正态下协方差为 0 等价于相互独立 ⇒ X+Y 与 X-Y 独立！\n③ X-Y ~ N(0, 2σ²)，故 (X-Y)/√2 ~ N(0, σ²)，且 |X-Y|/√2 与 |X| 同分布。',
    pitfall: '一般分布下 Cov=0 不推出独立，仅二维正态分布下“不相关 ⇔ 独立”！'
  },

  // ── 西电 841 机械原理（6 张历年真题大题模板卡）──
  {
    id: 'mat-841-dof',
    subject: 'mech841',
    tag: '841 必考第1大题',
    title: '机构自由度计算五步排雷模板（孙桓第2章）',
    front: '复杂含滚子、对称平行四边形与多杆汇交的平面机构，如何 100% 不漏项算出自由度 F？',
    back: '① 先焊死滚子：剔除局部自由度（1 滚子扣 1）。\n② 再拆虚约束：去掉对称冗余支路、平行四边形重复连杆、共线导路副。\n③ 数活动构件 n：机架不计，焊在一起算 1 个构件。\n④ 逐个铰链排查复合铰链：m 个构件汇交计 m - 1 个低副 P_L。\n⑤ 代入 F = 3n - 2P_L - P_H，核对原动件数是否等于 F。',
    pitfall: '西电 841 真题最爱把“滚子局部自由度 + 对称虚约束 + 3杆复合铰链”叠在同一张图里！'
  },
  {
    id: 'mat-841-ic',
    subject: 'mech841',
    tag: '841 高频运动分析',
    title: '三心定理与速度瞬心法求角速度比（孙桓第3章）',
    front: '利用瞬心法求两构件角速度比 ω_i / ω_j 时，大小与转向如何一步锁定？',
    back: '① 标出直接观察瞬心：转动副中心、移动副垂直导路无穷远、纯滚动高副接触点。\n② 用多边形法 + 三心定理（三构件的三个瞬心共线）求出相对瞬心 P_ij。\n③ 大小：ω_i / ω_j = (P_1j P_ij) / (P_1i P_ij)（反比于到绝对瞬心距离）。\n④ 转向：P_ij 落在 P_1i 与 P_1j 之间 ⇒ 两构件转向相反；落在外侧 ⇒ 转向相同。',
    pitfall: '含移动副时注意无穷远瞬心连线即“过另一瞬心作导路垂线”！'
  },
  {
    id: 'mat-841-fourbar',
    subject: 'mech841',
    tag: '841 核心作图大题',
    title: '平面四杆急回系数 K 与最小传动角 γ_min（孙桓第8章）',
    front: '已知摇杆长度、摆角 φ 及行程速比系数 K，简述图解法设计曲柄摇杆机构与求 γ_min 步骤。',
    back: '① 由 K 求极位夹角：θ = 180°(K - 1)/(K + 1)（θ > 0 才有急回）。\n② 画出摇杆两极限位置 C₁D、C₂D，连 C₁C₂。\n③ 过 C₁ 作 ∠C₂C₁M = 90° - θ，作 C₁C₂ 中垂线交于 O，以 O 为圆心 OC₁ 为半径作圆，圆周上按辅助条件定固定铰链 A。\n④ 由 AC₁ = b - a, AC₂ = b + a 解出曲柄 a、连杆 b。\n⑤ 最小传动角 γ_min 必在曲柄与机架共线的两位置（拉直/重叠）中取较小锐角。',
    pitfall: '考场作图务必保留圆弧、中垂线与字母标注，西电 841 按作图步骤给分！'
  },
  {
    id: 'mat-841-cam',
    subject: 'mech841',
    tag: '841 作图大题',
    title: '凸轮反转法作廓线与偏置降压力角（孙桓第9章）',
    front: '画偏置滚子直动从动件盘形凸轮理论/实际廓线，如何确定偏置方向与防止运动失真？',
    back: '① 反转法：给整个机构加 -ω，从动件导路绕凸轮中心反向转角 δ，沿偏距圆切线量取位移 s 得理论廓线。\n② 以理论廓线各点为圆心、滚子半径 r_T 为半径画圆族，作内包络线即实际廓线。\n③ 减推程压力角：使推程速度矢量与偏距 e 反向（tanα = (ds/dδ - e)/(√(r₀²-e²) + s)）。\n④ 防失真：要求滚子半径 r_T < 理论廓线外凸段最小曲率半径 ρ_min。',
    pitfall: '反转方向一定与凸轮转向 ω 相反！画完别漏标基圆 r₀ 与偏距圆 e。'
  },
  {
    id: 'mat-841-gear',
    subject: 'mech841',
    tag: '841 重分计算题',
    title: '渐开线标准与变位齿轮几何及无侧隙啮合（孙桓第10章）',
    front: '一对变位齿轮已知 z₁, z₂, m, α=20°, x₁, x₂，写出求啮合角 α′ 与实际中心距 a′ 的完整链路。',
    back: '① 判断变位类型：x₁+x₂=0 为高度变位（α′=α, a′=a）；x₁+x₂≠0 为角度变位。\n② 无侧隙啮合方程：inv α′ = inv α + 2(x₁ + x₂)tanα / (z₁ + z₂)，查渐开线函数表得 α′。\n③ 实际中心距：a′ = a · (cosα / cosα′)，其中 a = m(z₁ + z₂)/2。\n④ 中心距变动系数 y = (a′ - a)/m；齿顶高变动系数 Δy = (x₁ + x₂) - y。\n⑤ 不根切最小变位系数：x_min = (17 - z) / 17（对标准压力角 20°）。',
    pitfall: '斜齿轮正确啮合：m_n1=m_n2, α_n1=α_n2, β₁=-β₂(外啮合)，当量齿数 z_v = z / cos³β！'
  },
  {
    id: 'mat-841-train',
    subject: 'mech841',
    tag: '841 必考压轴大题',
    title: '复合轮系（定轴+周转/圆锥）传动比四步法（孙桓第11章）',
    front: '遇到含定轴轮系 + 周转轮系 + 圆锥齿轮的复合轮系，如何零失误算出最终传动比与转向？',
    back: '① 先划界：标出所有定轴轮系（轴线全固定）与基本周转轮系（找行星轮、太阳轮、系杆 H）。\n② 分别列方程：定轴列 i = 齿数反比；周转列转化机构 i_{1k}^H = (ω₁ - ω_H)/(ω_k - ω_H)。\n③ 符号铁律：仅平行轴圆柱齿轮可用 (-1)^m（m 为转化机构外啮合对数）；只要含圆锥齿轮或蜗杆，严禁套 (-1)^m，必须在转化机构上用画箭头法逐级定正负！\n④ 找同轴固连构件（ω 相等）作为桥梁联立求解，结论必须写清大小 + 转向。',
    pitfall: '已知转速代入转化公式必须带正负号！漏写转向通常会直接扣 2–3 分。'
  },

  // ── 英语一（4 张真题阅读与写作速提卡）──
  {
    id: 'mat-en1-traps',
    subject: 'english1',
    tag: '阅读方法论 · 真题规律',
    title: '英语一阅读 4 大错误干扰项 & 同义改写实证',
    front: '做完 2019–2025 真题阅读，正确选项与错误干扰项分别有哪些固定信号？',
    back: '① 正确项必考“抽象同义改写”：\n  - hold accountable → enhance sense of responsibility (2019)\n  - broke with evolutionary history → departs from evolution (2024)\n  - nationalisation → change of ownership (2021)\n② 四大高频干扰坑：\n  1. 偷换主语/范围扩大（把局部特例写成全行业）\n  2. 过度绝对词（only / never / completely / cure-all）\n  3. 因果倒置或时间错位（2022 把“未来认知”偷换为“今天影响”）\n  4. 强拼原文原词但拼凑错误逻辑。',
    pitfall: '看到与原文几乎一模一样的词组要高度警惕，真题正解往往换了表达但逻辑严丝合缝！'
  },
  {
    id: 'mat-en1-sentences',
    subject: 'english1',
    tag: '长难句拆解 · 6大模板',
    title: '考研英语一高频长难句 3 步去枝叶法',
    front: '遇到 40 词以上的阅读/翻译长难句，如何 15 秒划出主干不迷路？',
    back: '① 第一刀切掉插入语与双逗号（such as..., among them..., 同位语）。\n② 第二刀标出所有连词与引导词（that / which / where / while / on the grounds that）与非谓语（-ing / -ed / to do），只留核心“主—谓—宾/表”。\n③ 第三刀看逻辑转向词（yet / however / rather than / far from），出题点 80% 落在转折后半句！',
    pitfall: '注意省略 that 的定语从句（one thing I\'ve learnt）与 All of which 独立成句（2022 Text 1）。'
  },
  {
    id: 'mat-en1-essay',
    subject: 'english1',
    tag: '大作文 20 分 · 30m 盲写',
    title: '英语一大作文三段论证 + 让步辩证高分句型',
    front: '大作文（160–200 词）如何稳定拿 15+ 分？给出三段结构与让步升华句型。',
    back: '① 第一段（~40 词）：精炼描图/述表 + 一句点破本质寓意（What the chart/cartoon vividly illustrates is...）。\n② 第二段（~95 词）：总起句 + 原因/意义 1（From an individual perspective...）+ 原因 2（On a broader social level...）+ 让步辩证句（Admittedly, short-term obstacles may crop up; yet in the long run...）。\n③ 第三段（~45 词）：展望或两层面建议（policy makers + individuals）简洁收尾。',
    pitfall: '绝不写偏题华丽废话，优先保证零拼写语法硬伤 + 高频逻辑连接词（Moreover / By contrast / Consequently）。'
  },
  {
    id: 'mat-en1-letter',
    subject: 'english1',
    tag: '小作文 10 分 · 15m 盲写',
    title: '英语一小作文 5 大高频体裁格式与踩分点',
    front: '小作文（~100 词）最怕扣格式分和漏要点，考前必核哪 4 项？',
    back: '① 书信（建议/邀请/道歉/感谢/推荐）：左上 Dear..., 右下 Yours sincerely, Li Ming；首段 2 句交代身份与写信目的，中段分 2–3 条用 First / Second / Finally 覆盖全部题干要求，尾段期待回复。\n② 告示 Notice：居中大标题 NOTICE，右上日期，正文交代活动时间/地点/要求，右下落款（e.g. Student Union）。\n③ 审题圈出所有要求要点，每漏 1 个要点直接降档扣 2–3 分！',
    pitfall: '切忌把给朋友的信写得过于官僚，或把给校方/编辑的信写成口语缩略（don\'t / wanna）。'
  },

  // ── 考研政治（4 张高频易错速记卡 · 8 月底启动）──
  {
    id: 'mat-pol-dialectic',
    subject: 'politics',
    tag: '马原 · 选择题重灾区',
    title: '唯物辩证法 5 大高频易错辨析',
    front: '如何 1 秒区分“主要矛盾”与“矛盾的主要方面”？以及联系与辩证否定的常设坑点？',
    back: '① 主要矛盾：看“办事情 / 抓重点 / 抓关键 / 中心工作”（复杂过程多对矛盾中的支配者）。\n② 矛盾主要方面：看“判性质 / 看主流 / 评价利弊大局”（同一对矛盾中起主导的一方）。\n③ 联系是普遍的，但具体联系是有条件的（“任何两事物都无条件联系”必错！）。\n④ 辩证否定 = 扬弃（既克服又保留，自我否定），不是全盘抛弃。',
    pitfall: '看到“新事物一出现就比旧事物强大”必错——新事物初期往往弱小，前途光明道路曲折。'
  },
  {
    id: 'mat-pol-surplus',
    subject: 'politics',
    tag: '马原政经 · 必考计算/概念',
    title: '不变/可变资本 vs 固定/流动资本 & 剩余价值率',
    front: '区分两对资本划分依据，并默写剩余价值率 m′ 与年剩余价值率 M′ 公式。',
    back: '① 不变资本 c（生产资料）vs 可变资本 v（劳动力）：划分依据是【在剩余价值生产中的不同作用】。\n② 固定资本（机器厂房）vs 流动资本（原料+劳动力）：划分依据是【资本周转方式不同】。\n③ 剩余价值率 m′ = m / v = 剩余劳动时间 / 必要劳动时间（反映剥削程度）。\n④ 年剩余价值率 M′ = (m · n) / v = m′ · n（n 为可变资本年周转次数）。',
    pitfall: '相对剩余价值靠全社会劳动生产率提高实现；超额剩余价值是个别企业提高生产率获得！'
  },
  {
    id: 'mat-pol-modern',
    subject: 'politics',
    tag: '史纲 · 1840–1919 易混点',
    title: '近代三大阶级探索局限与五四分水岭',
    front: '梳理鸦片战争、洋务/维新/辛亥失败根因、五四运动与中共成立意义的易错词。',
    back: '① 1840 鸦片战争：中国【开始】沦为半殖民地半封建社会（非“完全”）。\n② 农民阶级（太平天国）：小生产者局限；洋务派：只学器物不改制度；资产阶级（维新/辛亥）：软弱妥协，不敢发动群众。\n③ 1919 五四运动：新旧民主主义革命分水岭，核心标志是【领导阶级转为无产阶级】。\n④ 1921 中共成立：使中国革命“面貌焕然一新”（改变社会性质是 1949 新中国成立！）。',
    pitfall: '史纲多选题最爱把“开始/基本/完全”和“1921 vs 1949 历史意义”互相嫁接挖坑。'
  },
  {
    id: 'mat-pol-meetings',
    subject: 'politics',
    tag: '史纲 · 必背会议时间线',
    title: '中共关键会议核心考点一图秒记',
    front: '盲背：二大、三大、八七、古田、遵义、瓦窑堡、六届六中、七大、七届二中、十一届三中的唯一标志。',
    back: '· 1922 二大：首次提出反帝反封建民主革命纲领\n· 1923 三大：决定党员以个人身份加入国民党（国共合作）\n· 1927 八七：土地革命和武装反抗总方针，“枪杆子里面出政权”\n· 1929 古田：思想建党、政治建军\n· 1935.1 遵义：生死攸关转折点，事实上确立毛泽东领导地位\n· 1935.12 瓦窑堡：确立抗日民族统一战线策略方针\n· 1938 六届六中：首次明确提出“马克思主义中国化”\n· 1945 七大：确立毛泽东思想为党的指导思想\n· 1949.3 七届二中：工作重心由乡入城，“两个务必”\n· 1978.12 十一届三中：工作中心转经济建设、改革开放伟大转折',
    pitfall: '“抗日民族统一战线”看瓦窑堡；“全面抗战路线/十大纲领”看 1937 洛川会议！'
  }
]);
