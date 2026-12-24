/**
 * Anti-collapse low-friction 10-minute micro-start state machine.
 * Triggers when:
 *   1. >= 2 consecutive recent focus sessions were interrupted in < 15 minutes (< 900s), OR
 *   2. User is >= 60 minutes overdue past planned start slot without starting focus.
 */

export function evaluateLowFrictionTrigger({ recentSessions = [], overdueMinutes = 0, nextTask = null }) {
  let consecutiveShortInterrupts = 0;
  for (const s of recentSessions) {
    if (s.interrupted && (s.actualSeconds ?? 0) < 900) {
      consecutiveShortInterrupts += 1;
    } else {
      break;
    }
  }

  const triggeredByInterrupts = consecutiveShortInterrupts >= 2;
  const triggeredByOverdue = overdueMinutes >= 60;
  const shouldPrompt = triggeredByInterrupts || triggeredByOverdue;

  if (!shouldPrompt) {
    return { shouldPrompt: false, reason: null, suggestedMicroAction: null };
  }

  const reason = triggeredByInterrupts
    ? `检测到连续 ${consecutiveShortInterrupts} 次中断专注小于 15 分钟`
    : `已逾期 ${overdueMinutes} 分钟未开始计划任务`;

  const actionTarget = nextTask
    ? `打开「${nextTask.title}」，只推进前 10 分钟的最小步骤（例如只看前 2 道例题或只画 1 张机构简图）`
    : '打开今日第一项核心任务，只专注 10 分钟即可停下或自然续跑';

  return {
    shouldPrompt: true,
    reason,
    durationMinutes: 10,
    headline: '看起来今天有点启动困难，切换到 10 分钟微启动？',
    suggestedMicroAction: actionTarget
  };
}
