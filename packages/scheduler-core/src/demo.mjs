import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  generateFullSchedule,
  evaluateDayStatus,
  rolloverUnfinishedTasks,
  detectSubjectLag,
  checkMathRatioGuardrail,
  scheduleNextMistakeReview,
  parseSpotlightCommand,
  evaluateLowFrictionTrigger
} from './index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const syllabusPath = path.resolve(__dirname, '../data/study_syllabus_2028.json');
const syllabus = JSON.parse(fs.readFileSync(syllabusPath, 'utf8'));

// Sample due mistake card & undergrad exam-week overload day
const sampleMistakes = [
  {
    id: 'mc-001',
    subject: 'math1',
    bookRef: '张宇1000题 A组',
    pageNo: '14',
    questionNo: '1.8',
    coreInsight: '洛必达法则使用前必须验证 0/0 且导数极限存在',
    masteryLevel: 'fuzzy',
    intervalStep: 1,
    intervalDays: 3,
    reviewCount: 1,
    lastReviewedDate: '2026-12-21',
    nextReviewDate: '2026-12-24',
    archived: false
  }
];

const schedule = generateFullSchedule(syllabus, {
  overloadDates: { '2026-12-28': 'exam_week' },
  mistakeCards: sampleMistakes
});

console.log('=== KyanFocus 361-Day Schedule Verification ===');
console.log(`Target: ${syllabus.profile.targetUniversity} ${syllabus.profile.targetSchool}`);
console.log(`Period: ${schedule.days[0].date} -> ${schedule.days.at(-1).date} (${schedule.totalStudyDays} study days) | Exam Day: ${schedule.examDate}`);

// 1. Sample 4-phase snapshots
for (const sampleDate of ['2026-12-24', '2026-12-28', '2027-07-05', '2027-08-26', '2027-10-10', '2027-12-05']) {
  const day = schedule.days.find((d) => d.date === sampleDate);
  console.log(`\n[${day.date}] Day ${day.dayIndex} | 距初试 ${day.daysUntilExam} 天 | 阶段: ${day.phaseName} | 模式: ${day.overloadMode}`);
  for (const t of day.tasks) {
    console.log(`  - (${t.tier.padEnd(10)}) [${t.subject.padEnd(8)}] ${t.recommendedSlot} · ${t.estimatedMinutes}m · ${t.title}`);
  }
}

// 2. Demonstrate Dynamic Rollover (Strategy A: defer_next_day & Strategy B: spread_phase)
// Mark English done on 2026-12-24, leave Math1 & Mech841 unfinished -> rollover!
const day1 = schedule.days[0];
const enTask = day1.tasks.find((t) => t.subject === 'english1');
enTask.status = 'completed';

const rolledNext = rolloverUnfinishedTasks(schedule, '2026-12-24', 'defer_next_day');
console.log('\n=== Dynamic Rollover Demo A: defer_next_day (2026-12-24 -> 2026-12-25) ===');
console.log(`Moved core tasks: ${rolledNext.movedTasks.length} | Compressed flexible tasks: ${rolledNext.compressedFlexibleTasks.length}`);
const dec25 = rolledNext.schedule.days[1];
for (const t of dec25.tasks) {
  console.log(`  - [${t.status.padEnd(8)}] (${t.tier.padEnd(8)}) ${t.estimatedMinutes}m · ${t.title}`);
}

const rolledSpread = rolloverUnfinishedTasks(schedule, '2026-12-24', 'spread_phase');
console.log('\n=== Dynamic Rollover Demo B: spread_phase (evenly spread across remaining foundation days) ===');
console.log(`Created evenly distributed slices: ${rolledSpread.movedTasks.length}`);
for (const m of rolledSpread.movedTasks.slice(0, 6)) {
  console.log(`  - ${m.fromDate} -> ${m.toDate} | ${m.subject} | +${m.minutes}m (${m.taskId})`);
}

// 3. Demonstrate Lag > 3 Days + Math Ratio < 40% Guardrail
const lagCheck = detectSubjectLag(schedule, '2026-12-30');
console.log('\n=== Lag Guardrail Check (as of 2026-12-30 with unpaid days) ===');
console.log(lagCheck.alerts.map((a) => `  [RED] ${a.message}`).join('\n'));

const simulatedDays = schedule.days.slice(0, 7).map((d) => ({
  ...d,
  actualMinutes: { math1: 60, mech841: 70, english1: 60, politics: 0 }
}));
const mathGuard = checkMathRatioGuardrail(simulatedDays, '2026-12-30', 7);
console.log('\n=== Math 1 Ratio Guardrail (< 40%) ===');
console.log(`  7d Math Ratio: ${(mathGuard.ratio * 100).toFixed(1)}% | Triggered: ${mathGuard.triggered} | ${mathGuard.message}`);

// 4. Ebbinghaus + Spotlight + Micro-Start Demo
const nextCard = scheduleNextMistakeReview(sampleMistakes[0], 'mastered', '2026-12-24');
console.log('\n=== Ebbinghaus Next Review (mastered on 2026-12-24) ===');
console.log(`  step=${nextCard.intervalStep}, interval=${nextCard.intervalDays}d -> nextReviewDate=${nextCard.nextReviewDate}`);

console.log('\n=== Spotlight Local Command Parser ===');
for (const cmd of ['开 50 数学', '延 机械原理 分摊', '记 错题 1000题 P14 #1.8', '杂 取快递', '自由度']) {
  console.log(`  "${cmd}" =>`, JSON.stringify(parseSpotlightCommand(cmd)));
}

const micro = evaluateLowFrictionTrigger({
  recentSessions: [
    { interrupted: true, actualSeconds: 420 },
    { interrupted: true, actualSeconds: 610 }
  ],
  nextTask: day1.tasks[0]
});
console.log('\n=== Anti-Collapse Micro-Start Trigger ===');
console.log(' ', JSON.stringify(micro));

// 5. Passing line evaluation check
const evalBefore = evaluateDayStatus(day1);
console.log('\n=== Minimum Passing Line Check (Day 1 before math/mistake clear) ===');
console.log(' ', JSON.stringify(evalBefore));
