import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  diffDays,
  generateFullSchedule,
  buildPreStartWarmupDay,
  evaluateDayStatus,
  rolloverUnfinishedTasks,
  detectShelvedGap,
  previewShelveReflow,
  autoHealScheduleForToday,
  detectSubjectLag,
  checkMathRatioGuardrail,
  scheduleNextMistakeReview,
  parseSpotlightCommand,
  evaluateLowFrictionTrigger,
  buildBuiltinTemplates,
  parseImportedSyllabus,
  exportSyllabusToJson,
  encodeSyncPairingCode,
  decodeSyncPairingCode,
  ENGLISH1_TRICKY_VOCAB,
  XIDIAN_841_CHECKLISTS,
  EXAM_PACER_PRESETS,
  inferSessionActivityType,
  computeLecturePracticeRatio,
  match841Checklist,
  computeWeaknessHeatmap,
  buildWeeklyScoreCheckup,
  BUILTIN_VOCAB_PASSAGES,
  tokenizePassageParagraph,
  extractSentenceForWord,
  buildAiPassageGeneratorPrompt,
  parseImportedVocabPassage,
  REAL_ENGLISH1_READINGS,
  STUDY_MATERIAL_CARDS
} from '../src/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const syllabus = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../data/study_syllabus_2028.json'), 'utf8')
);

test('361-day exact timeline spans 2026-12-24 to 2027-12-19 with exam on 2027-12-20', () => {
  assert.equal(diffDays('2026-12-24', '2027-12-20'), 361);
  const schedule = generateFullSchedule(syllabus);
  assert.equal(schedule.totalStudyDays, 361);
  assert.equal(schedule.days[0].date, '2026-12-24');
  assert.equal(schedule.days[0].daysUntilExam, 361);
  assert.equal(schedule.days[0].phaseCode, 'foundation');
  assert.equal(schedule.days.at(-1).date, '2027-12-19');
  assert.equal(schedule.days.at(-1).daysUntilExam, 1);
  assert.equal(schedule.days.at(-1).phaseCode, 'sprint');
});

test('Politics activates strictly on 2027-08-25 inside intensive phase', () => {
  const schedule = generateFullSchedule(syllabus);
  const aug24 = schedule.days.find((d) => d.date === '2027-08-24');
  const aug25 = schedule.days.find((d) => d.date === '2027-08-25');
  assert.equal(aug24.targetMinutes.politics, 0);
  assert.equal(aug24.tasks.some((t) => t.subject === 'politics'), false);
  assert.ok(aug25.targetMinutes.politics > 0);
  assert.equal(aug25.tasks.some((t) => t.subject === 'politics' && t.tier === 'core'), true);
});

test('Undergrad exam_week / full_lab de-loading reduces load to maintenance baseline and removes flexible tasks', () => {
  const schedule = generateFullSchedule(syllabus, {
    overloadDates: { '2027-01-05': 'exam_week', '2027-03-18': 'full_lab' }
  });
  const normalDay = schedule.days.find((d) => d.date === '2027-01-04');
  const examDay = schedule.days.find((d) => d.date === '2027-01-05');

  assert.ok(examDay.targetMinutes.math1 < normalDay.targetMinutes.math1);
  assert.equal(examDay.overloadMode, 'exam_week');
  assert.equal(examDay.tasks.some((t) => t.tier === 'flexible'), false);
  assert.equal(examDay.tasks.some((t) => t.subject === 'english1' && t.tier === 'core'), true);
});

test('Dynamic rollover defer_next_day moves unfinished core tasks and compresses T+1 flexible tasks', () => {
  const schedule = generateFullSchedule(syllabus);
  const { schedule: next, movedTasks, compressedFlexibleTasks } = rolloverUnfinishedTasks(
    schedule,
    '2026-12-24',
    'defer_next_day'
  );
  assert.ok(movedTasks.length >= 3);
  assert.ok(compressedFlexibleTasks.length >= 1);
  const dec25 = next.days.find((d) => d.date === '2026-12-25');
  assert.equal(dec25.tasks.some((t) => t.rolloverCount === 1 && t.title.startsWith('[顺延]')), true);
  assert.equal(dec25.tasks.some((t) => t.tier === 'flexible' && t.status === 'skipped'), true);
});

test('Dynamic rollover spread_phase distributes unfinished core tasks across future normal days', () => {
  const schedule = generateFullSchedule(syllabus, {
    overloadDates: { '2026-12-25': 'exam_week' }
  });
  const { movedTasks } = rolloverUnfinishedTasks(schedule, '2026-12-24', 'spread_phase');
  assert.ok(movedTasks.length > 0);
  // Should skip overloaded 2026-12-25 when spreading
  assert.equal(movedTasks.some((m) => m.toDate === '2026-12-25'), false);
});

test('Subject lag > 3 days emits red alert and Math < 40% guardrail triggers in foundation/intensive', () => {
  const schedule = generateFullSchedule(syllabus);
  const lag = detectSubjectLag(schedule, '2026-12-29'); // 5 past days unfinished
  assert.equal(lag.lagDaysBySubject.math1, 5);
  assert.ok(lag.alerts.some((a) => a.subject === 'math1' && a.severity === 'red'));

  const lowMathDays = schedule.days.slice(0, 7).map((d) => ({
    ...d,
    actualMinutes: { math1: 50, mech841: 60, english1: 60, politics: 0 }
  }));
  const guardLow = checkMathRatioGuardrail(lowMathDays, '2026-12-30', 7);
  assert.equal(guardLow.triggered, true);
  assert.ok(guardLow.ratio < 0.4);

  const healthyMathDays = schedule.days.slice(0, 7).map((d) => ({
    ...d,
    actualMinutes: { math1: 150, mech841: 50, english1: 60, politics: 0 }
  }));
  const guardOk = checkMathRatioGuardrail(healthyMathDays, '2026-12-30', 7);
  assert.equal(guardOk.triggered, false);
});

test('Minimum passing line requires Math quota + English vocab + all due Ebbinghaus mistakes cleared', () => {
  const card = {
    id: 'm1',
    subject: 'math1',
    bookRef: '1000题',
    pageNo: '14',
    questionNo: '1.8',
    masteryLevel: 'forgot',
    intervalStep: 0,
    intervalDays: 1,
    reviewCount: 0,
    nextReviewDate: '2026-12-24',
    archived: false
  };
  const schedule = generateFullSchedule(syllabus, { mistakeCards: [card] });
  const day1 = schedule.days[0];
  day1.actualMinutes.math1 = day1.targetMinutes.math1;
  day1.vocabCheckedIn = true;

  // Still has 1 pending due mistake -> passing line false
  assert.equal(evaluateDayStatus(day1).passingLineMet, false);

  // Should not duplicate the 2026-12-24 card onto future unrelated days (e.g. 2027-07-05)
  const julyDay = schedule.days.find((d) => d.date === '2027-07-05');
  assert.equal(julyDay.tasks.some((t) => t.tier === 'ebbinghaus'), false);

  // Clear due mistake -> passing line true
  day1.tasks.find((t) => t.tier === 'ebbinghaus').status = 'completed';
  assert.equal(evaluateDayStatus(day1).passingLineMet, true);
});

test('Ebbinghaus Anki-Lite adjusts intervals dynamically on forgot / fuzzy / mastered', () => {
  const base = { id: 'c1', intervalStep: 1, intervalDays: 3, reviewCount: 1, masteryLevel: 'fuzzy' };
  const mastered = scheduleNextMistakeReview(base, 'mastered', '2026-12-24');
  assert.equal(mastered.intervalDays, 7);
  assert.equal(mastered.nextReviewDate, '2026-12-31');

  const forgot = scheduleNextMistakeReview(mastered, 'forgot', '2026-12-31');
  assert.equal(forgot.intervalStep, 0);
  assert.equal(forgot.intervalDays, 1);
  assert.equal(forgot.nextReviewDate, '2027-01-01');
});

test('Spotlight local Chinese parser & low-friction 10-min micro-start trigger work offline', () => {
  const c1 = parseSpotlightCommand('开 50 数学');
  assert.equal(c1.type, 'start_focus');
  assert.equal(c1.minutes, 50);
  assert.equal(c1.subject, 'math1');

  const c2 = parseSpotlightCommand('延 机械原理 分摊');
  assert.equal(c2.type, 'defer_subject');
  assert.equal(c2.subject, 'mech841');
  assert.equal(c2.strategy, 'spread_phase');

  const c3 = parseSpotlightCommand('记 错题 880 P45 #12');
  assert.equal(c3.type, 'log_mistake');
  assert.equal(c3.pageNo, '45');
  assert.equal(c3.questionNo, '12');

  const c4 = parseSpotlightCommand('杂 取快递');
  assert.equal(c4.type, 'thought_dump');
  assert.equal(c4.content, '取快递');

  const c5 = parseSpotlightCommand('自由度');
  assert.equal(c5.type, 'formula_lookup');
  assert.ok(c5.matches.some((m) => m.id === 'f-841-dof'));

  const micro = evaluateLowFrictionTrigger({
    recentSessions: [
      { interrupted: true, actualSeconds: 300 },
      { interrupted: true, actualSeconds: 500 }
    ]
  });
  assert.equal(micro.shouldPrompt, true);
  assert.equal(micro.durationMinutes, 10);
});

test('Auto-calendar adapts weekday/weekend, auto-deloads undergrad finals, and adds Sunday review', () => {
  const schedule = generateFullSchedule(syllabus, { autoCalendar: true });
  const weekday = schedule.days.find((d) => d.date === '2026-12-24'); // Thu
  const saturday = schedule.days.find((d) => d.date === '2026-12-26'); // Sat
  const sunday = schedule.days.find((d) => d.date === '2026-12-27'); // Sun
  const finalsDay = schedule.days.find((d) => d.date === '2027-01-08'); // Auto exam_week

  assert.ok(saturday.targetMinutes.math1 > weekday.targetMinutes.math1);
  assert.equal(sunday.tasks.some((t) => t.id.includes('sun-review')), true);
  assert.equal(finalsDay.overloadMode, 'exam_week');
  assert.equal(finalsDay.isAutoDeLoaded, true);

  // Auto-heal automatically absorbs yesterday's unfinished core work without user action
  const healRes = autoHealScheduleForToday(schedule, '2026-12-25');
  assert.equal(healRes.healed, true);
  assert.equal(healRes.strategy, 'defer_next_day');

  // Pre-start date produces ready warmup day
  const warmup = buildPreStartWarmupDay('2026-10-01', '2027-12-20', syllabus.milestones);
  assert.equal(warmup.tasks.length, 3);
  assert.ok(warmup.daysUntilExam > 361);
});

test('Shelving for several days clears guilt/lag and reflows full syllabus cleanly from resume date', () => {
  const preview = previewShelveReflow(syllabus, {
    shelveStartDate: '2026-12-24',
    resumeDate: '2026-12-31',
    autoCalendar: true,
    reason: '暂时没空先搁置'
  });

  assert.equal(preview.addedShelvedDays, 7);
  assert.equal(preview.shelveEndDate, '2026-12-30');
  assert.equal(preview.reflowedSchedule.shelvedDays, 7);
  assert.equal(preview.reflowedSchedule.activeStudyDays, 354);

  const day1 = preview.reflowedSchedule.days.find((d) => d.date === '2026-12-24');
  assert.equal(day1.overloadMode, 'shelved');
  assert.equal(day1.tasks.length, 0);
  assert.equal(day1.targetMinutes.math1, 0);
  assert.equal(day1.shelvedResumeDate, '2026-12-31');
  assert.equal(evaluateDayStatus(day1).isShelved, true);

  // Zero red lag alerts on resume day because shelved days are intentional rest
  const lag = detectSubjectLag(preview.reflowedSchedule, '2026-12-31');
  assert.equal(lag.alerts.length, 0);

  // Resume day picks up right from Chapter 1 without dropping any chapter
  const resumeMath = preview.resumeDayPreview.tasks.find((t) => t.subject === 'math1' && t.tier === 'core');
  assert.ok(resumeMath.title.includes('第1讲 函数极限与连续'));
});

test('Returning after multi-day untouched gap triggers shelve-reflow instead of overdue pileup', () => {
  const schedule = generateFullSchedule(syllabus, { autoCalendar: true });
  const gap = detectShelvedGap(schedule, '2026-12-29'); // 5 untouched days (24..28)
  assert.equal(gap.hasGap, true);
  assert.equal(gap.idleDays, 5);
  assert.equal(gap.gapStartDate, '2026-12-24');
  assert.equal(gap.gapEndDate, '2026-12-28');

  // Auto-heal should NOT dump overdue [顺延] clutter onto today when gap >= 2 days
  const heal = autoHealScheduleForToday(schedule, '2026-12-29');
  assert.equal(heal.healed, false);
  assert.equal(heal.needsShelveReflow, true);
  assert.equal(heal.movedTasks.length, 0);

  // Spotlight shelve & reflow commands parse locally
  const s1 = parseSpotlightCommand('搁置 7 天');
  assert.equal(s1.type, 'shelve_days');
  assert.equal(s1.days, 7);

  const s2 = parseSpotlightCommand('从今天重排');
  assert.equal(s2.type, 'reflow_from_today');
});

test('Universal multi-major templates and 3-format plan importer (JSON / Markdown / CSV) generate valid schedules', () => {
  const templates = buildBuiltinTemplates(syllabus);
  assert.equal(templates.length, 4);
  const cs408 = templates.find((t) => t.id === 'cs-408-2028');
  assert.ok(cs408);
  const csSchedule = generateFullSchedule(cs408.syllabus, { autoCalendar: true });
  assert.equal(csSchedule.totalStudyDays, 361);
  assert.ok(csSchedule.days[0].tasks.some((t) => t.title.includes('数据结构')));

  // Fenced AI JSON import (minimal schema -> auto-builds 4 proportional phases)
  const aiFenced = [
    '这里是 AI 为你生成的计划：',
    '```json',
    JSON.stringify({
      planName: '浙大计算机 408 200天冲刺',
      profile: {
        targetUniversity: '浙江大学',
        targetSchool: '计算机科学与技术学院',
        startDate: '2027-06-03',
        examDate: '2027-12-20',
        subjects: {
          math1: { name: '数学一' },
          mech841: { name: '408 计算机综合' },
          english1: { name: '英语一' },
          politics: { name: '政治', startDate: '2027-09-01' }
        }
      },
      units: [
        { phase: 'foundation', subject: '408 计算机综合', chapter: '数据结构', title: '王道线性表与树', sessions: 12, estimatedMinutes: 90 }
      ]
    }),
    '```'
  ].join('\n');

  const jsonRes = parseImportedSyllabus(aiFenced);
  assert.equal(jsonRes.ok, true);
  assert.equal(jsonRes.summary.totalStudyDays, 200);
  assert.equal(jsonRes.summary.subjectNames.mech841, '408 计算机综合');
  const customSched = generateFullSchedule(jsonRes.syllabus, { autoCalendar: true });
  assert.equal(customSched.totalStudyDays, 200);
  assert.ok(exportSyllabusToJson(jsonRes.syllabus).includes('浙江大学'));

  // Markdown outline import
  const mdInput = [
    '# 目标：哈尔滨工业大学 航天学院 | 起始日期：2027-03-01 | 考试日期：2027-12-20',
    '- 科目1：数学一',
    '- 科目2：801 自动控制原理',
    '- 科目3：英语一',
    '- 科目4：思想政治理论（2027-08-25启动）',
    '## 基础期',
    '- [801 自动控制原理] 根轨迹与频域分析：画伯德图与奈奎斯特判据 | 胡寿松《自动控制原理》 | 15次 | 90分钟',
    '- [数学一] 高数基础：微分中值定理 | 核心讲义 | 10次 | 150分钟'
  ].join('\n');

  const mdRes = parseImportedSyllabus(mdInput);
  assert.equal(mdRes.ok, true);
  assert.equal(mdRes.summary.subjectNames.mech841, '801 自动控制原理');
  const mdSched = generateFullSchedule(mdRes.syllabus);
  assert.equal(mdSched.days[0].date, '2027-03-01');
  assert.ok(mdSched.days[0].tasks.some((t) => t.title.includes('根轨迹与频域分析')));

  // CSV import
  const csvInput = [
    '阶段,科目,章节,任务,教材,次数,分钟',
    '基础期,专业课,第1章 电路模型,基尔霍夫定律例题精刷,邱关源《电路》,8,75'
  ].join('\n');
  const csvRes = parseImportedSyllabus(csvInput);
  assert.equal(csvRes.ok, true);
  assert.ok(csvRes.syllabus.units.some((u) => u.chapter === '第1章 电路模型'));

  // Cross-device pairing code round-trip (KYANPAIR2 supporting GitHub Private Repo + Supabase)
  const code = encodeSyncPairingCode({
    githubRepo: 'icts-hub/kyanfocus-data',
    githubToken: 'github_pat_test_123',
    githubBranch: 'main',
    supabaseUrl: 'https://demo.supabase.co',
    supabaseAnonKey: 'anon-key-123',
    userId: 'user-uuid-456',
    webAiUrl: 'https://gemini.google.com/app',
    subscribedPlanUrl: 'https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/cs-408-2028.json'
  });
  assert.ok(code.startsWith('KYANPAIR2:'));
  const decoded = decodeSyncPairingCode(code);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.config.githubRepo, 'icts-hub/kyanfocus-data');
  assert.equal(decoded.config.githubToken, 'github_pat_test_123');
  assert.equal(decoded.config.supabaseUrl, 'https://demo.supabase.co');
  assert.equal(decoded.config.userId, 'user-uuid-456');
});

test('Partial mobile syllabus JSON (missing phases/milestones) auto-normalizes instead of crashing generateFullSchedule', () => {
  const mobilePartial = {
    schemaVersion: '1.1.0',
    planId: 'xidian-841-2028',
    planName: '西电机电 2028 · 841 机械原理',
    profile: {
      targetUniversity: '西安电子科技大学',
      targetSchool: '机电工程学院',
      startDate: '2026-12-24',
      examDate: '2027-12-20',
      subjects: {
        math1: { name: '数学一', ringSlot: 'outer' },
        mech841: { name: '841 机械原理', ringSlot: 'middle' },
        english1: { name: '英语一', ringSlot: 'inner' },
        politics: { name: '思想政治理论', ringSlot: 'auxiliary' }
      }
    },
    units: [
      {
        key: 'mob-xd-1',
        phase: 'foundation',
        subject: 'math1',
        tier: 'core',
        book: '张宇基础30讲',
        chapter: '第1讲',
        title: '极限与连续',
        sessions: 30,
        estimatedMinutes: 150
      }
    ]
  };

  const sched = generateFullSchedule(mobilePartial, { asOfDate: '2027-01-01', autoCalendar: true });
  assert.equal(sched.totalStudyDays, 361);
  assert.equal(sched.days.length, 361);
  assert.ok(sched.days.some((d) => d.date === '2027-01-01'));
  assert.ok(Array.isArray(sched.milestones) && sched.milestones.length > 0);
});

test('v2.1 Exam-Efficiency Banks, 1:2 Lecture:Practice Gate, 841 Pitfall Matcher, Weakness Heatmap & Weekly Checkup', () => {
  assert.equal(ENGLISH1_TRICKY_VOCAB.length, 20);
  assert.equal(XIDIAN_841_CHECKLISTS.length, 8);
  assert.equal(EXAM_PACER_PRESETS.length, 4);

  assert.equal(inferSessionActivityType('张宇基础30讲 第2讲 视频网课'), 'lecture');
  assert.equal(inferSessionActivityType('1000题 A组极限刷题'), 'practice');
  assert.equal(inferSessionActivityType('真题盲做重练', 'standard'), 'blind_retest');

  const heavyLecture = computeLecturePracticeRatio(
    [
      { subject: 'math1', planDate: '2027-01-02', actualSeconds: 5400, taskTitle: '张宇基础30讲听课' },
      { subject: 'math1', planDate: '2027-01-02', actualSeconds: 2400, taskTitle: '1000题刷题' }
    ],
    7,
    '2027-01-02'
  );
  assert.equal(heavyLecture.triggered, true);
  assert.ok(heavyLecture.lectureShare > 0.4);

  const healthyPractice = computeLecturePracticeRatio(
    [
      { subject: 'math1', planDate: '2027-01-02', actualSeconds: 1800, taskTitle: '张宇基础30讲听课' },
      { subject: 'math1', planDate: '2027-01-02', actualSeconds: 7200, taskTitle: '1000题刷题' }
    ],
    7,
    '2027-01-02'
  );
  assert.equal(healthyPractice.triggered, false);

  const matched = match841Checklist('第11章 复合轮系与周转轮系传动比');
  assert.equal(matched.id, 'chk-841-ch11');

  const heatmap = computeWeaknessHeatmap(
    [
      { subject: 'mech841', bookRef: '孙桓第2章', coreInsight: '虚约束与复合铰链漏判', masteryLevel: 'forgot' },
      { subject: 'math1', bookRef: '张宇1000题', coreInsight: '泰勒展开求极限', masteryLevel: 'fuzzy' }
    ],
    [{ subject: 'mech841', taskTitle: '第10章 齿轮根切计算刷题', actualSeconds: 3600 }]
  );
  assert.equal(heatmap.find((t) => t.id === 'hm-841-ch2').status, 'red');
  assert.equal(heatmap.find((t) => t.id === 'hm-m1-limit').status, 'yellow');
  assert.equal(heatmap.find((t) => t.id === 'hm-841-ch10').status, 'green');

  const checkup = buildWeeklyScoreCheckup({
    asOfDate: '2027-01-02',
    sessions: [
      { subject: 'math1', planDate: '2027-01-02', actualSeconds: 5400, taskTitle: '张宇基础30讲听课' },
      { subject: 'mech841', planDate: '2027-01-02', actualSeconds: 3600, taskTitle: '841 轮系刷题' }
    ],
    mistakes: [
      { subject: 'mech841', bookRef: '孙桓第2章', coreInsight: '虚约束漏判', errorCause: '审题漏条件', masteryLevel: 'forgot' }
    ]
  });
  assert.equal(checkup.topErrorCause, '审题漏条件');
  assert.ok(checkup.prompt.includes('西电机电 2028'));
});

test('v2.2 Contextual Article-Vocab Engine covers all 20 tricky words, highlights inflections, and imports AI JSON / plain text', () => {
  assert.equal(BUILTIN_VOCAB_PASSAGES.length, 6);
  const coveredWords = new Set(
    BUILTIN_VOCAB_PASSAGES.flatMap((p) => p.targetWords.map((tw) => tw.word.toLowerCase()))
  );
  for (const tv of ENGLISH1_TRICKY_VOCAB) {
    assert.ok(coveredWords.has(tv.word.toLowerCase()), `Missing tricky word in passages: ${tv.word}`);
  }

  // Inflection matching (yielded -> yield, practices -> practice)
  const p2 = BUILTIN_VOCAB_PASSAGES.find((p) => p.id === 'vp-neuro-plasticity');
  const tokens = tokenizePassageParagraph(p2.paragraphs[1], p2.targetWords);
  assert.ok(tokens.some((t) => t.normalized === 'yielded' && t.target?.word === 'yield'));

  const sent = extractSentenceForWord(p2.paragraphs[1], 'yielded');
  assert.ok(sent.includes('longitudinal trials'));

  const prompt = buildAiPassageGeneratorPrompt([{ word: 'blanket', examMeaning: '一刀切的' }]);
  assert.ok(prompt.includes('blanket'));
  assert.ok(prompt.includes('targetWords'));

  // Parse fenced Web AI JSON
  const aiJson = [
    '```json',
    JSON.stringify({
      title: 'Test Passage',
      zhTitle: '测试短文',
      topic: '测试',
      targetWords: [{ word: 'reserve', familiarMeaning: '预订', examMeaning: '保留意见', collocation: 'with reserve' }],
      paragraphs: ['Critics greeted the draft with noticeable reserve.'],
      zhTranslation: ['批评者对草案抱有明显保留意见。']
    }),
    '```'
  ].join('\n');
  const parsedJson = parseImportedVocabPassage(aiJson);
  assert.equal(parsedJson.ok, true);
  assert.equal(parsedJson.passage.targetWords[0].word, 'reserve');

  // Parse raw plain-text Economist snippet -> auto-matches tricky words!
  const plainRes = parseImportedVocabPassage(
    'Grid Reform\n\nRegulators avoided a blanket ban and sought to address structural practices.',
    ENGLISH1_TRICKY_VOCAB
  );
  assert.equal(plainRes.ok, true);
  assert.equal(plainRes.passage.title, 'Grid Reform');
  assert.ok(plainRes.passage.targetWords.some((w) => w.word === 'blanket'));
  assert.ok(plainRes.passage.targetWords.some((w) => w.word === 'address'));
  assert.ok(plainRes.passage.targetWords.some((w) => w.word === 'practice'));
});

test('v2.3 Real Kaoyan English-1 Past Readings (2019-2025) & 20 Cross-Subject Study Material Cards integrity', () => {
  assert.equal(REAL_ENGLISH1_READINGS.length, 8);
  const totalQ = REAL_ENGLISH1_READINGS.reduce((sum, r) => sum + r.questions.length, 0);
  assert.equal(totalQ, 39);
  for (const r of REAL_ENGLISH1_READINGS) {
    assert.ok(r.paragraphs.length >= 3);
    assert.ok(r.targetWords.length >= 4);
    for (const q of r.questions) {
      assert.equal(q.options.length, 4);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    }
  }

  assert.equal(STUDY_MATERIAL_CARDS.length, 20);
  for (const subj of ['math1', 'mech841', 'english1', 'politics']) {
    assert.ok(STUDY_MATERIAL_CARDS.some((c) => c.subject === subj));
  }
});
