import { addDays, diffDays } from './dateUtils.mjs';

/**
 * Base Anki-Lite Ebbinghaus intervals in days: 1 -> 3 -> 7 -> 15 -> 30 (and 60 extended).
 */
export const EBBINGHAUS_BASE_INTERVALS = Object.freeze([1, 3, 7, 15, 30, 60]);

/**
 * Pure transition for a single mistake card review.
 * @param {object} card
 * @param {'forgot' | 'fuzzy' | 'mastered'} mastery
 * @param {string} reviewDate ISO YYYY-MM-DD
 */
export function scheduleNextMistakeReview(card, mastery, reviewDate) {
  const currentStep = Number.isInteger(card.intervalStep) ? card.intervalStep : 0;
  const prevDays = Number.isFinite(card.intervalDays) ? card.intervalDays : 1;

  let nextStep = currentStep;
  let nextIntervalDays = 1;

  if (mastery === 'forgot') {
    nextStep = 0;
    nextIntervalDays = EBBINGHAUS_BASE_INTERVALS[0]; // 1 day
  } else if (mastery === 'fuzzy') {
    // Hold steady or soften back to 3 days for reinforcement
    nextStep = Math.min(Math.max(1, currentStep), 2);
    nextIntervalDays =
      currentStep === 0
        ? EBBINGHAUS_BASE_INTERVALS[1] // 3 days
        : Math.max(2, Math.round(prevDays * 0.85));
  } else if (mastery === 'mastered') {
    nextStep = Math.min(currentStep + 1, EBBINGHAUS_BASE_INTERVALS.length - 1);
    nextIntervalDays = EBBINGHAUS_BASE_INTERVALS[nextStep];
  } else {
    throw new Error(`Unsupported mastery feedback: ${mastery}`);
  }

  return {
    ...card,
    masteryLevel: mastery,
    intervalStep: nextStep,
    intervalDays: nextIntervalDays,
    reviewCount: (card.reviewCount ?? 0) + 1,
    lastReviewedDate: reviewDate,
    nextReviewDate: addDays(reviewDate, nextIntervalDays)
  };
}

/**
 * Collects mistake cards scheduled for `planDate`:
 * - On `asOfDate` (today), includes all overdue + today-due cards (`nextReviewDate <= planDate`).
 * - On future dates (`planDate > asOfDate`), includes only cards whose exact `nextReviewDate === planDate`
 *   so an unreviewed card is not duplicated onto every future day of the 361-day projection.
 */
export function buildDueMistakeTasks(planDate, mistakeCards = [], asOfDate = planDate) {
  const isTodayOrPast = diffDays(planDate, asOfDate) >= 0;
  const due = mistakeCards
    .filter((c) => {
      if (c.archived) return false;
      if (isTodayOrPast) {
        return diffDays(c.nextReviewDate, planDate) >= 0;
      }
      return c.nextReviewDate === planDate;
    })
    .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));

  return due.map((card) => {
    const overdueDays = Math.max(0, diffDays(card.nextReviewDate, planDate));
    const stageLabel = `第${card.intervalDays}天复查`;
    return {
      id: `ebb-${planDate}-${card.id}`,
      planDate,
      subject: card.subject,
      tier: 'ebbinghaus',
      mistakeCardId: card.id,
      title: `[错题·${stageLabel}] ${card.bookRef}${card.pageNo ? ` P${card.pageNo}` : ''}${card.questionNo ? ` #${card.questionNo}` : ''}`,
      sourceRef: card.coreInsight || '点击三档掌握度反馈（忘记 / 模糊 / 掌握）',
      recommendedSlot: '20:30-21:00',
      estimatedMinutes: 10,
      actualMinutes: 0,
      status: 'pending',
      rolloverCount: overdueDays
    };
  });
}
