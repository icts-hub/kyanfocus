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
  evaluateLowFrictionTrigger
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
