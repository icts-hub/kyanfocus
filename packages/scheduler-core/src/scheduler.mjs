import { addDays, diffDays, listDatesInclusive } from './dateUtils.mjs';
import { buildDueMistakeTasks } from './ebbinghaus.mjs';

/**
 * Expand unit definitions for a phase & subject into an ordered session queue.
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
        title: total > 1 ? `${u.chapter} · ${u.title}（${s}/${total}）` : `${u.chapter} · ${u.title}`,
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
 * plus exam day metadata (2027-12-20). Pure & deterministic.
 *
 * @param {object} syllabus Parsed study_syllabus_2028.json
 * @param {object} [options]
 * @param {Record<string, 'normal'|'exam_week'|'full_lab'>} [options.overloadDates]
 * @param {Array<object>} [options.mistakeCards]
 */
export function generateFullSchedule(syllabus, options = {}) {
  const overloadDates = options.overloadDates ?? {};
  const mistakeCards = options.mistakeCards ?? [];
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
  const subjects = ['math1', 'mech841', 'english1', 'politics'];
  for (const phase of syllabus.phases) {
    queues[phase.code] = { core: {}, flexible: {} };
    for (const subj of subjects) {
      queues[phase.code].core[subj] = buildSubjectSessionQueue(syllabus.units, phase.code, subj, 'core');
      queues[phase.code].flexible[subj] = buildSubjectSessionQueue(syllabus.units, phase.code, subj, 'flexible');
    }
  }
  const cursors = {};
  for (const phase of syllabus.phases) {
    cursors[phase.code] = {
      core: { math1: 0, mech841: 0, english1: 0, politics: 0 },
      flexible: { math1: 0, mech841: 0, english1: 0, politics: 0 }
    };
  }

  const days = [];
  for (let idx = 0; idx < allStudyDates.length; idx++) {
    const date = allStudyDates[idx];
    const phase = phaseByDate.get(date);
    if (!phase) {
      throw new Error(`Date ${date} is not covered by any phase in syllabus`);
    }

    const overloadMode = overloadDates[date] ?? 'normal';
    const isDeLoaded = overloadMode !== 'normal';
    const politicsActive =
      !phase.politicsStartDate || diffDays(phase.politicsStartDate, date) >= 0;

    const targetMinutes = {
      math1: isDeLoaded ? phase.deLoadBaseline.math1 : phase.dailyTargetMinutes.math1,
      mech841: isDeLoaded ? phase.deLoadBaseline.mech841 : phase.dailyTargetMinutes.mech841,
      english1: isDeLoaded ? phase.deLoadBaseline.english1 : phase.dailyTargetMinutes.english1,
      politics:
        politicsActive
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
          sourceRef: overloadMode === 'exam_week' ? '本科期末周降载保底模式' : '实验满课日降载保底模式',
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

    // 3. Flexible tasks (skipped on de-loaded days; compressed first during rollover)
    if (!isDeLoaded) {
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

    const upcomingMilestones = syllabus.milestones
      .map((m) => ({ ...m, daysRemaining: diffDays(date, m.date) }))
      .filter((m) => m.daysRemaining >= 0)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);

    days.push({
      dayIndex: idx + 1,
      date,
      daysUntilExam: diffDays(date, examDate),
      phaseCode: phase.code,
      phaseName: phase.name,
      overloadMode,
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
 * Strategies:
 *   - 'defer_next_day': Move unfinished core tasks to T+1 and compress T+1 flexible tasks first.
 *   - 'spread_phase': Evenly distribute unfinished core tasks across remaining normal days in the current phase.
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
      movedTasks.push({ fromDate, toDate: nextDay.date, taskId: clone.id, subject: clone.subject, minutes: clone.estimatedMinutes });
    }

    // Compress flexible tasks on T+1 first to absorb load and prevent avalanche
    let minutesToTrim = incomingMinutes;
    for (const ft of nextDay.tasks) {
      if (minutesToTrim <= 0) break;
      if (ft.tier === 'flexible' && ft.status === 'pending') {
        ft.status = 'skipped';
        minutesToTrim -= ft.estimatedMinutes;
        compressedFlexibleTasks.push({ date: nextDay.date, taskId: ft.id, savedMinutes: ft.estimatedMinutes });
      }
    }
  } else {
    // 'spread_phase': evenly spread unfinished core minutes across remaining non-overloaded days in same phase
    const phaseCandidates = nextDays
      .slice(sourceIdx + 1)
      .filter((d) => d.phaseCode === sourceDay.phaseCode && d.overloadMode === 'normal');

    const targets = phaseCandidates.length > 0 ? phaseCandidates : nextDays.slice(sourceIdx + 1);
    if (targets.length === 0) {
      return { schedule: { ...schedule, days: nextDays }, movedTasks: [], compressedFlexibleTasks: [] };
    }

    // Spread each unfinished task across up to 3 upcoming days (minimum 20-min slice)
    for (const task of unfinishedCore) {
      task.status = 'deferred';
      const sliceCount = Math.min(targets.length, Math.max(1, Math.min(4, Math.floor(task.estimatedMinutes / 30))));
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
        movedTasks.push({ fromDate, toDate: targetDay.date, taskId: sliceTask.id, subject: sliceTask.subject, minutes: mins });

        // Trim matching flexible task if present
        const flex = targetDay.tasks.find((t) => t.tier === 'flexible' && t.status === 'pending');
        if (flex && mins >= flex.estimatedMinutes) {
          flex.status = 'skipped';
          compressedFlexibleTasks.push({ date: targetDay.date, taskId: flex.id, savedMinutes: flex.estimatedMinutes });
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
 * Detects subjects lagging > 3 days behind baseline plan (counts distinct past days with unfinished core work).
 */
export function detectSubjectLag(schedule, asOfDate) {
  const subjects = ['math1', 'mech841', 'english1', 'politics'];
  const lagDaysBySubject = { math1: 0, mech841: 0, english1: 0, politics: 0 };

  for (const day of schedule.days) {
    if (diffDays(day.date, asOfDate) <= 0) continue; // only strictly past days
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
      message: `${schedule.profile.subjects[s].name}已落后原计划 ${lagDaysBySubject[s]} 天，建议切换「均匀分摊至本阶段剩余天数」重排。`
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
      ? `近 ${windowDays} 天数学一有效时长占比 ${(ratio * 100).toFixed(1)}%，低于 40% 护栏，建议明日优先保障上午数学块。`
      : null
  };
}
