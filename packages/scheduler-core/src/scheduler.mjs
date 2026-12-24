import { addDays, diffDays, listDatesInclusive, parseIsoDate } from './dateUtils.mjs';
import { buildDueMistakeTasks } from './ebbinghaus.mjs';

/**
 * Built-in Xidian University undergraduate academic calendar windows (auto-applied so the user never plans manually):
 * - exam_week: automatic baseline maintenance de-load to prevent dual collapse during undergrad finals
 * - vacation_boost: winter/summer break deep-study capacity boost
 */
export const DEFAULT_AUTO_CALENDAR = Object.freeze({
  examWeeks: [
    { start: '2027-01-04', end: '2027-01-15', label: '大三上学期期末考周（自动保底降载）' },
    { start: '2027-06-21', end: '2027-07-02', label: '大三下学期期末考周（自动保底降载）' }
  ],
  vacationBoosts: [
    { start: '2027-01-20', end: '2027-02-21', label: '寒假黄金集中期' },
    { start: '2027-07-05', end: '2027-08-31', label: '暑假高强度强化期' }
  ]
});

export function getIsoWeekday(iso) {
  return new Date(parseIsoDate(iso)).getUTCDay(); // 0=Sun, 6=Sat
}

export function isWeekend(iso) {
  const dow = getIsoWeekday(iso);
  return dow === 0 || dow === 6;
}

export function resolveAutoCalendarContext(iso, customCalendar = DEFAULT_AUTO_CALENDAR) {
  const examMatch = customCalendar.examWeeks.find(
    (w) => diffDays(w.start, iso) >= 0 && diffDays(iso, w.end) >= 0
  );
  if (examMatch) {
    return { autoOverloadMode: 'exam_week', calendarTag: examMatch.label, capacityMultiplier: 1 };
  }
  const vacMatch = customCalendar.vacationBoosts.find(
    (w) => diffDays(w.start, iso) >= 0 && diffDays(iso, w.end) >= 0
  );
  if (vacMatch) {
    return { autoOverloadMode: 'normal', calendarTag: vacMatch.label, capacityMultiplier: 1.15 };
  }
  if (isWeekend(iso)) {
    return {
      autoOverloadMode: 'normal',
      calendarTag: getIsoWeekday(iso) === 0 ? '周日深度学习 + 自动周复盘' : '周六深度学习加练',
      capacityMultiplier: 1.2
    };
  }
  return { autoOverloadMode: 'normal', calendarTag: '工作日标准节奏', capacityMultiplier: 1 };
}

/**
 * Generates concrete, directly actionable step descriptions for each session slice
 * so the user opens the app and immediately knows the exact step to execute without thinking.
 */
function buildConcreteStepTitle(unit, sessionIndex, totalSessions) {
  if (totalSessions <= 1) {
    return `${unit.chapter} · ${unit.title}`;
  }
  const ratio = sessionIndex / totalSessions;
  let stepAction = '';
  if (unit.subject === 'math1') {
    if (unit.phase === 'foundation') {
      stepAction =
        sessionIndex === 1
          ? '听课精讲 + 梳理核心定义与公式（听课:刷题 1:2）'
          : ratio <= 0.6
          ? '精刷《基础30讲》例题 + 1000题 A组基础过关'
          : '1000题 A组综合演练 + 易错计算复盘';
    } else if (unit.phase === 'intensive') {
      stepAction =
        ratio <= 0.45
          ? '《强化36讲》专题方法论 + 典型母题精析'
          : '1000题 B/C组限时专题突破 + 归纳解题模板';
    } else if (unit.phase === 'past_papers') {
      stepAction =
        sessionIndex % 2 === 1
          ? '上午 08:30–11:30 限时 3h 整套真题模拟'
          : '昨日真题逐题订正 + 薄弱知识点回炉';
    } else {
      stepAction = '李林 6/4 套卷限时全真模考 + 错题本高频速览';
    }
  } else if (unit.subject === 'mech841') {
    if (unit.phase === 'foundation') {
      stepAction =
        ratio <= 0.5
          ? '通读孙桓教材对应小节 + 整理考纲概念笔记'
          : '完成教材例题推演 + 课后基础概念题';
    } else if (unit.phase === 'intensive') {
      stepAction =
        ratio <= 0.4
          ? '吃透孙桓核心定理与作图步骤（规范标注）'
          : '精刷孙桓课后精选习题 + 总结 841 计算模板';
    } else if (unit.phase === 'past_papers') {
      stepAction =
        sessionIndex % 2 === 1
          ? '下午 14:00–16:30 西电 841 历年真题限时演练'
          : '高频画图（瞬心/速度/连杆/凸轮）与轮系错题复盘';
    } else {
      stepAction = '841 全真限时模考 + 圆规直尺作图与公式核对';
    }
  } else if (unit.subject === 'english1') {
    stepAction = unit.title;
  } else {
    stepAction = unit.title;
  }

  return `${unit.chapter} · ${stepAction}（第 ${sessionIndex}/${totalSessions} 步）`;
}

/**
 * Expand unit definitions for a phase & subject into an ordered concrete session queue.
 */
function buildSubjectSessionQueue(units, phaseCode, subject, tier) {
  const matching = units.filter(
    (u) => u.phase === phaseCode && u.subject === subject && u.tier === tier
  );
  const queue = [];
  for (const u of matching) {
    const total = Math.max(1, u.sessions ?? 1);
    for (let s = 1; s <= total; s++) {
      queue.push({
        unitKey: u.key,
        subject: u.subject,
        tier: u.tier,
        book: u.book,
        chapter: u.chapter,
        title: buildConcreteStepTitle(u, s, total),
        sourceRef: `${u.book} · ${u.chapter}`,
        recommendedSlot: u.recommendedSlot ?? '09:00-11:00',
        estimatedMinutes: u.estimatedMinutes,
        sessionIndex: s,
        totalSessions: total
      });
    }
  }
  return queue;
}

/**
 * Generates exact day-by-day plans for the entire 361-day 2028 Kaoyan timeline (2026-12-24 -> 2027-12-19)
 * plus optional pre-start warmup days if `asOfDate < startDate`, and optional automatic university calendar
 * weekday/weekend/exam-week adaptation (`autoCalendar`). Pure & deterministic.
 */
export function generateFullSchedule(syllabus, options = {}) {
  const overloadDates = options.overloadDates ?? {};
  const mistakeCards = options.mistakeCards ?? [];
  const autoCalendar = options.autoCalendar ?? false;
  const startDate = syllabus.profile.startDate;
  const asOfDate = options.asOfDate ?? startDate;
  const examDate = syllabus.profile.examDate;
  const lastStudyDate = addDays(examDate, -1); // 2027-12-19 (Day 361)

  const allStudyDates = listDatesInclusive(startDate, lastStudyDate);
  const phaseByDate = new Map();
  for (const phase of syllabus.phases) {
    for (const d of listDatesInclusive(phase.startDate, phase.endDate)) {
      phaseByDate.set(d, phase);
    }
  }

  // Pre-build session queues per phase/subject/tier
  const queues = {};
  const cursors = {};
  const subjects = ['math1', 'mech841', 'english1', 'politics'];
  for (const phase of syllabus.phases) {
    queues[phase.code] = { core: {}, flexible: {} };
    cursors[phase.code] = {
      core: { math1: 0, mech841: 0, english1: 0, politics: 0 },
      flexible: { math1: 0, mech841: 0, english1: 0, politics: 0 }
    };
    for (const subj of subjects) {
      queues[phase.code].core[subj] = buildSubjectSessionQueue(syllabus.units, phase.code, subj, 'core');
      queues[phase.code].flexible[subj] = buildSubjectSessionQueue(syllabus.units, phase.code, subj, 'flexible');
    }
  }

  const days = [];
  for (let idx = 0; idx < allStudyDates.length; idx++) {
    const date = allStudyDates[idx];
    const phase = phaseByDate.get(date);
    if (!phase) {
      throw new Error(`Date ${date} is not covered by any phase in syllabus`);
    }

    const calCtx = autoCalendar
      ? resolveAutoCalendarContext(date)
      : { autoOverloadMode: 'normal', calendarTag: '标准节奏', capacityMultiplier: 1 };

    // Explicit user override takes precedence; otherwise auto-calendar decides seamlessly
    const overloadMode = overloadDates[date] ?? calCtx.autoOverloadMode;
    const isDeLoaded = overloadMode !== 'normal';
    const politicsActive =
      !phase.politicsStartDate || diffDays(phase.politicsStartDate, date) >= 0;

    const round5 = (n) => Math.max(15, Math.round(n / 5) * 5);
    const mult = isDeLoaded ? 1 : calCtx.capacityMultiplier;

    const targetMinutes = {
      math1: isDeLoaded
        ? phase.deLoadBaseline.math1
        : round5(phase.dailyTargetMinutes.math1 * mult),
      mech841: isDeLoaded
        ? phase.deLoadBaseline.mech841
        : round5(phase.dailyTargetMinutes.mech841 * mult),
      english1: isDeLoaded
        ? phase.deLoadBaseline.english1
        : round5(phase.dailyTargetMinutes.english1 * (mult > 1 ? 1.1 : 1)),
      politics: politicsActive
        ? isDeLoaded
          ? phase.deLoadBaseline.politics
          : phase.dailyTargetMinutes.politics
        : 0
    };

    const tasks = [];
    let taskSeq = 1;

    // 1. Core must-do tasks (decide 3-ring closure)
    for (const subj of subjects) {
      const budget = targetMinutes[subj];
      if (budget <= 0) continue;

      if (isDeLoaded) {
        const label =
          subj === 'english1'
            ? '保底维护：红宝书/墨墨核心词打卡 40 词'
            : subj === 'math1'
            ? '保底维护：数学一保持手感 2 道计算题（防断手感）'
            : subj === 'mech841'
            ? '保底维护：841 机械原理核心概念/公式速记 1 节'
            : '保底维护：政治选择题 15 题速刷';

        tasks.push({
          id: `t-${date}-${taskSeq++}`,
          planDate: date,
          subject: subj,
          tier: 'core',
          unitKey: `deload-${phase.code}-${subj}`,
          title: label,
          sourceRef:
            overloadMode === 'exam_week'
              ? calCtx.autoOverloadMode === 'exam_week'
                ? '校历自动识别期末周 · 保底防雪崩'
                : '本科期末周降载保底模式'
              : '实验满课日降载保底模式',
          recommendedSlot: subj === 'math1' ? '08:30-09:10' : '21:00-21:30',
          estimatedMinutes: budget,
          actualMinutes: 0,
          status: 'pending',
          rolloverCount: 0
        });
      } else {
        const q = queues[phase.code].core[subj];
        const curIdx = cursors[phase.code].core[subj];
        if (q.length > 0) {
          const item = q[Math.min(curIdx, q.length - 1)];
          cursors[phase.code].core[subj] = curIdx + 1;
          tasks.push({
            id: `t-${date}-${taskSeq++}`,
            planDate: date,
            subject: subj,
            tier: 'core',
            unitKey: item.unitKey,
            title: item.title,
            sourceRef: item.sourceRef,
            recommendedSlot: item.recommendedSlot,
            estimatedMinutes: budget,
            actualMinutes: 0,
            status: 'pending',
            rolloverCount: 0
          });
        }
      }
    }

    // 2. Ebbinghaus due mistakes auto-injected
    const dueMistakeTasks = buildDueMistakeTasks(date, mistakeCards, asOfDate);
    for (const mt of dueMistakeTasks) {
      tasks.push(mt);
    }

    // 3. Flexible tasks (skipped on de-loaded days; Sunday auto-adds Weekly Review & Error Sweep)
    if (!isDeLoaded) {
      if (autoCalendar && getIsoWeekday(date) === 0) {
        tasks.push({
          id: `t-${date}-sun-review`,
          planDate: date,
          subject: 'math1',
          tier: 'flexible',
          unitKey: 'auto-sunday-review',
          title: '周日自动复盘：一键打包周数据 Prompt + 本周错题本速扫',
          sourceRef: '系统自动编排 · 每周日晚复盘',
          recommendedSlot: '21:00-21:30',
          estimatedMinutes: 30,
          actualMinutes: 0,
          status: 'pending',
          rolloverCount: 0
        });
      } else {
        for (const subj of subjects) {
          const fq = queues[phase.code].flexible[subj];
          if (fq.length === 0) continue;
          const curIdx = cursors[phase.code].flexible[subj];
          const item = fq[Math.min(curIdx, fq.length - 1)];
          cursors[phase.code].flexible[subj] = curIdx + 1;
          tasks.push({
            id: `t-${date}-${taskSeq++}`,
            planDate: date,
            subject: subj,
            tier: 'flexible',
            unitKey: item.unitKey,
            title: item.title,
            sourceRef: item.sourceRef,
            recommendedSlot: item.recommendedSlot,
            estimatedMinutes: item.estimatedMinutes,
            actualMinutes: 0,
            status: 'pending',
            rolloverCount: 0
          });
        }
      }
    }

    const upcomingMilestones = syllabus.milestones
      .map((m) => ({ ...m, daysRemaining: diffDays(date, m.date) }))
      .filter((m) => m.daysRemaining >= 0)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);

    const todayMilestone = syllabus.milestones.find((m) => m.date === date) ?? null;

    days.push({
      dayIndex: idx + 1,
      date,
      daysUntilExam: diffDays(date, examDate),
      phaseCode: phase.code,
      phaseName: phase.name,
      overloadMode,
      calendarTag: calCtx.calendarTag,
      isAutoDeLoaded: autoCalendar && !overloadDates[date] && calCtx.autoOverloadMode !== 'normal',
      todayMilestone,
      targetMinutes,
      actualMinutes: { math1: 0, mech841: 0, english1: 0, politics: 0 },
      vocabCheckedIn: false,
      tasks,
      upcomingMilestones: upcomingMilestones.slice(0, 3)
    });
  }

  return {
    profile: syllabus.profile,
    examDate,
    totalStudyDays: days.length,
    milestones: syllabus.milestones,
    days
  };
}

/**
 * Generates an automatic single-day pre-start warmup plan if the real system date
 * is earlier than `2026-12-24`, so the user always gets an instant date-based plan.
 */
export function buildPreStartWarmupDay(date, examDate, milestones = []) {
  const weekend = isWeekend(date);
  return {
    dayIndex: 0,
    date,
    daysUntilExam: diffDays(date, examDate),
    phaseCode: 'foundation',
    phaseName: '考前预热',
    overloadMode: 'normal',
    calendarTag: weekend ? '周末轻量预热' : '工作日轻量预热',
    isAutoDeLoaded: false,
    todayMilestone: null,
    targetMinutes: {
      math1: weekend ? 90 : 60,
      mech841: weekend ? 45 : 30,
      english1: 45,
      politics: 0
    },
    actualMinutes: { math1: 0, mech841: 0, english1: 0, politics: 0 },
    vocabCheckedIn: false,
    tasks: [
      {
        id: `warmup-${date}-1`,
        planDate: date,
        subject: 'math1',
        tier: 'core',
        unitKey: 'warmup-math1',
        title: '高数前置热身：函数、极限与基本求导公式速览（张宇30讲预习）',
        sourceRef: '系统按当前日期自动生成的预热计划',
        recommendedSlot: '09:00-10:00',
        estimatedMinutes: weekend ? 90 : 60,
        actualMinutes: 0,
        status: 'pending',
        rolloverCount: 0
      },
      {
        id: `warmup-${date}-2`,
        planDate: date,
        subject: 'mech841',
        tier: 'core',
        unitKey: 'warmup-mech841',
        title: '841 前置热身：浏览孙桓《机械原理》目录与西电考纲章节',
        sourceRef: '系统按当前日期自动生成的预热计划',
        recommendedSlot: '15:00-15:30',
        estimatedMinutes: weekend ? 45 : 30,
        actualMinutes: 0,
        status: 'pending',
        rolloverCount: 0
      },
      {
        id: `warmup-${date}-3`,
        planDate: date,
        subject: 'english1',
        tier: 'core',
        unitKey: 'warmup-english1',
        title: '红宝书 / 墨墨核心词每日循环 50 词',
        sourceRef: '系统按当前日期自动生成的预热计划',
        recommendedSlot: '19:30-20:15',
        estimatedMinutes: 45,
        actualMinutes: 0,
        status: 'pending',
        rolloverCount: 0
      }
    ],
    upcomingMilestones: milestones
      .map((m) => ({ ...m, daysRemaining: diffDays(date, m.date) }))
      .filter((m) => m.daysRemaining >= 0)
      .sort((a, b) => a.daysRemaining - b.daysRemaining)
      .slice(0, 3)
  };
}

/**
 * Evaluate minimum daily passing line & Apple Fitness 3-ring percentages.
 * Minimum passing line = Math target met + English vocab checked in + all due Ebbinghaus mistakes cleared.
 */
export function evaluateDayStatus(dayPlan) {
  const mathPct =
    dayPlan.targetMinutes.math1 > 0
      ? Math.min(1, dayPlan.actualMinutes.math1 / dayPlan.targetMinutes.math1)
      : 1;
  const mech841Pct =
    dayPlan.targetMinutes.mech841 > 0
      ? Math.min(1, dayPlan.actualMinutes.mech841 / dayPlan.targetMinutes.mech841)
      : 1;
  const englishPct =
    dayPlan.targetMinutes.english1 > 0
      ? Math.min(1, dayPlan.actualMinutes.english1 / dayPlan.targetMinutes.english1)
      : 1;

  const dueMistakes = dayPlan.tasks.filter((t) => t.tier === 'ebbinghaus');
  const dueMistakesCleared = dueMistakes.every((t) => t.status === 'completed');
  const mathMet = mathPct >= 1;
  const englishVocabMet =
    Boolean(dayPlan.vocabCheckedIn) ||
    dayPlan.tasks.some((t) => t.subject === 'english1' && t.tier === 'core' && t.status === 'completed');

  const passingLineMet = mathMet && englishVocabMet && dueMistakesCleared;
  const threeRingsClosed = mathPct >= 1 && mech841Pct >= 1 && englishPct >= 1;

  return {
    rings: {
      outerMath1: Number(mathPct.toFixed(3)),
      middleMech841: Number(mech841Pct.toFixed(3)),
      innerEnglish1: Number(englishPct.toFixed(3))
    },
    mathMet,
    englishVocabMet,
    dueMistakesCleared,
    passingLineMet,
    threeRingsClosed
  };
}

/**
 * Anti-avalanche Dynamic Rollover at 24:00 for unfinished core tasks.
 */
export function rolloverUnfinishedTasks(schedule, fromDate, strategy = 'defer_next_day') {
  if (strategy !== 'defer_next_day' && strategy !== 'spread_phase') {
    throw new Error(`Invalid rollover strategy: ${strategy}`);
  }

  const nextDays = schedule.days.map((d) => ({
    ...d,
    targetMinutes: { ...d.targetMinutes },
    actualMinutes: { ...d.actualMinutes },
    tasks: d.tasks.map((t) => ({ ...t }))
  }));

  const sourceIdx = nextDays.findIndex((d) => d.date === fromDate);
  if (sourceIdx === -1) {
    throw new Error(`Date ${fromDate} not found in schedule`);
  }

  const sourceDay = nextDays[sourceIdx];
  const unfinishedCore = sourceDay.tasks.filter(
    (t) => t.tier === 'core' && t.status !== 'completed' && t.status !== 'deferred'
  );

  if (unfinishedCore.length === 0) {
    return {
      schedule: { ...schedule, days: nextDays },
      movedTasks: [],
      compressedFlexibleTasks: []
    };
  }

  const movedTasks = [];
  const compressedFlexibleTasks = [];

  if (strategy === 'defer_next_day') {
    const nextDay = nextDays[sourceIdx + 1];
    if (!nextDay) {
      return {
        schedule: { ...schedule, days: nextDays },
        movedTasks: [],
        compressedFlexibleTasks: []
      };
    }

    let incomingMinutes = 0;
    for (const task of unfinishedCore) {
      task.status = 'deferred';
      const clone = {
        ...task,
        id: `${task.id}-r${task.rolloverCount + 1}`,
        planDate: nextDay.date,
        status: 'pending',
        rolloverCount: task.rolloverCount + 1,
        title: `[顺延] ${task.title.replace(/^\[顺延\]\s*/, '')}`
      };
      nextDay.tasks.unshift(clone);
      nextDay.targetMinutes[clone.subject] =
        (nextDay.targetMinutes[clone.subject] ?? 0) + clone.estimatedMinutes;
      incomingMinutes += clone.estimatedMinutes;
      movedTasks.push({
        fromDate,
        toDate: nextDay.date,
        taskId: clone.id,
        subject: clone.subject,
        minutes: clone.estimatedMinutes
      });
    }

    let minutesToTrim = incomingMinutes;
    for (const ft of nextDay.tasks) {
      if (minutesToTrim <= 0) break;
      if (ft.tier === 'flexible' && ft.status === 'pending') {
        ft.status = 'skipped';
        minutesToTrim -= ft.estimatedMinutes;
        compressedFlexibleTasks.push({
          date: nextDay.date,
          taskId: ft.id,
          savedMinutes: ft.estimatedMinutes
        });
      }
    }
  } else {
    const phaseCandidates = nextDays
      .slice(sourceIdx + 1)
      .filter((d) => d.phaseCode === sourceDay.phaseCode && d.overloadMode === 'normal');

    const targets = phaseCandidates.length > 0 ? phaseCandidates : nextDays.slice(sourceIdx + 1);
    if (targets.length === 0) {
      return { schedule: { ...schedule, days: nextDays }, movedTasks: [], compressedFlexibleTasks: [] };
    }

    for (const task of unfinishedCore) {
      task.status = 'deferred';
      const sliceCount = Math.min(
        targets.length,
        Math.max(1, Math.min(4, Math.floor(task.estimatedMinutes / 30)))
      );
      const baseSlice = Math.floor(task.estimatedMinutes / sliceCount);
      let remainder = task.estimatedMinutes - baseSlice * sliceCount;

      for (let i = 0; i < sliceCount; i++) {
        const targetDay = targets[i];
        const mins = baseSlice + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;

        const sliceTask = {
          ...task,
          id: `${task.id}-sp${i + 1}`,
          planDate: targetDay.date,
          status: 'pending',
          estimatedMinutes: mins,
          rolloverCount: task.rolloverCount + 1,
          title: `[分摊 ${i + 1}/${sliceCount}] ${task.title.replace(/^\[(顺延|分摊[^\]]*)\]\s*/, '')}`
        };
        targetDay.tasks.push(sliceTask);
        targetDay.targetMinutes[sliceTask.subject] =
          (targetDay.targetMinutes[sliceTask.subject] ?? 0) + mins;
        movedTasks.push({
          fromDate,
          toDate: targetDay.date,
          taskId: sliceTask.id,
          subject: sliceTask.subject,
          minutes: mins
        });

        const flex = targetDay.tasks.find((t) => t.tier === 'flexible' && t.status === 'pending');
        if (flex && mins >= flex.estimatedMinutes) {
          flex.status = 'skipped';
          compressedFlexibleTasks.push({
            date: targetDay.date,
            taskId: flex.id,
            savedMinutes: flex.estimatedMinutes
          });
        }
      }
    }
  }

  return {
    schedule: { ...schedule, days: nextDays },
    movedTasks,
    compressedFlexibleTasks
  };
}

/**
 * Zero-effort automatic schedule healing as of `todayIso`:
 * Automatically detects yesterday's unfinished core items and chooses the safest strategy
 * (<=2 lag days -> defer_next_day compressing flexible; >=3 lag days -> spread_phase).
 */
export function autoHealScheduleForToday(schedule, todayIso) {
  const yesterday = addDays(todayIso, -1);
  const yDay = schedule.days.find((d) => d.date === yesterday);
  if (!yDay) {
    return { healed: false, strategy: null, summary: null, schedule, movedTasks: [], compressedFlexibleTasks: [] };
  }
  const hasUnfinishedYesterday = yDay.tasks.some(
    (t) => t.tier === 'core' && t.status === 'pending'
  );
  if (!hasUnfinishedYesterday) {
    return { healed: false, strategy: null, summary: null, schedule, movedTasks: [], compressedFlexibleTasks: [] };
  }

  const lag = detectSubjectLag(schedule, todayIso);
  const maxLag = Math.max(...Object.values(lag.lagDaysBySubject));
  const strategy = maxLag >= 3 ? 'spread_phase' : 'defer_next_day';
  const res = rolloverUnfinishedTasks(schedule, yesterday, strategy);

  return {
    healed: res.movedTasks.length > 0,
    strategy,
    summary:
      strategy === 'spread_phase'
        ? `已自动将 ${yesterday} 未完成项均匀分摊至后续常规学习日（避开期末周）`
        : `已自动将 ${yesterday} 未完成核心项顺延至今日，并压缩弹性任务防超载`,
    ...res
  };
}

/**
 * Detects subjects lagging > 3 days behind baseline plan.
 */
export function detectSubjectLag(schedule, asOfDate) {
  const subjects = ['math1', 'mech841', 'english1', 'politics'];
  const lagDaysBySubject = { math1: 0, mech841: 0, english1: 0, politics: 0 };

  for (const day of schedule.days) {
    if (diffDays(day.date, asOfDate) <= 0) continue;
    for (const subj of subjects) {
      const hasUnfinished = day.tasks.some(
        (t) =>
          t.subject === subj &&
          t.tier === 'core' &&
          (t.status === 'pending' || t.status === 'deferred')
      );
      if (hasUnfinished) {
        lagDaysBySubject[subj] += 1;
      }
    }
  }

  const alerts = subjects
    .filter((s) => lagDaysBySubject[s] > 3)
    .map((s) => ({
      subject: s,
      lagDays: lagDaysBySubject[s],
      severity: 'red',
      message: `${schedule.profile.subjects[s].name}已落后原计划 ${lagDaysBySubject[s]} 天，系统可一键均匀分摊重排。`
    }));

  return { lagDaysBySubject, alerts };
}

/**
 * Math 1 Ratio Guardrail: during foundation & intensive phases, alerts if rolling 7d/30d share < 40%.
 */
export function checkMathRatioGuardrail(days, asOfDate, windowDays = 7) {
  const windowStart = addDays(asOfDate, -(windowDays - 1));
  const slice = days.filter(
    (d) => diffDays(windowStart, d.date) >= 0 && diffDays(d.date, asOfDate) >= 0
  );

  let mathTotal = 0;
  let grandTotal = 0;
  let inGuardedPhase = false;

  for (const d of slice) {
    if (d.phaseCode === 'foundation' || d.phaseCode === 'intensive') {
      inGuardedPhase = true;
    }
    const m = d.actualMinutes.math1 ?? 0;
    const all =
      m +
      (d.actualMinutes.mech841 ?? 0) +
      (d.actualMinutes.english1 ?? 0) +
      (d.actualMinutes.politics ?? 0);
    mathTotal += m;
    grandTotal += all;
  }

  const ratio = grandTotal > 0 ? mathTotal / grandTotal : 0;
  const threshold = 0.40;
  const triggered = inGuardedPhase && grandTotal > 0 && ratio < threshold;

  return {
    windowDays,
    mathMinutes: mathTotal,
    totalMinutes: grandTotal,
    ratio: Number(ratio.toFixed(4)),
    threshold,
    triggered,
    message: triggered
      ? `近 ${windowDays} 天数学一有效时长占比 ${(ratio * 100).toFixed(1)}%，低于 40% 护栏，明日已优先保障上午数学块。`
      : null
  };
}
