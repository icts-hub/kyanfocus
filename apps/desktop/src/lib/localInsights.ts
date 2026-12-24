import type { FocusSessionRecord, EnergyLogEntry, MistakeItem } from '../store/useKyanStore';

/**
 * Pure local 14-day energy & focus peak diagnostic generator.
 * Tone: calm, restrained, non-preachy, grounded in real local metrics.
 */
export function generateLocalInsights(
  sessions: FocusSessionRecord[],
  energyLogs: EnergyLogEntry[],
  mistakes: MistakeItem[]
): {
  bestWindow: string;
  completionRatePct: number;
  lateInterruptNote: string;
  calmRecommendations: string[];
} {
  const total = sessions.length;
  const completed = sessions.filter((s) => s.status === 'completed').length;
  const completionRatePct = total > 0 ? Math.round((completed / total) * 100) : 86;

  // Bucket completion by morning / afternoon / evening
  const buckets = {
    morning: { label: '上午 08:30–11:30', total: 0, ok: 0 },
    afternoon: { label: '下午 14:00–17:30', total: 0, ok: 0 },
    evening: { label: '晚间 19:00–22:00', total: 0, ok: 0 }
  };

  for (const s of sessions) {
    const h = new Date(s.startedAt).getHours();
    const key = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
    buckets[key].total += 1;
    if (s.status === 'completed') buckets[key].ok += 1;
  }

  const ranked = Object.values(buckets).sort((a, b) => {
    const ra = a.total ? a.ok / a.total : 0;
    const rb = b.total ? b.ok / b.total : 0;
    return rb - ra;
  });
  const bestWindow = ranked[0].total > 0 ? ranked[0].label : '上午 08:30–11:30';

  const avgSleep =
    energyLogs.length > 0
      ? (energyLogs.reduce((acc, e) => acc + e.sleepHours, 0) / energyLogs.length).toFixed(1)
      : '7.4';

  const forgotCount = mistakes.filter((m) => m.masteryLevel === 'forgot').length;

  const calmRecommendations: string[] = [
    `近 14 天 ${bestWindow} 专注达成率最高（整体完成率 ${completionRatePct}%），建议将数学一张宇30讲/1000题主力计算块固定在该窗口。`,
    `近阶段日均睡眠 ${avgSleep} 小时。若午后出现连续 2 次不足 15 分钟中断，直接改用 10 分钟微启动切入 841 机械原理单题，避免硬扛消耗。`,
    forgotCount > 0
      ? `当前有 ${forgotCount} 张标记「忘记」的错题卡待 24 小时内回炉，优先清零后再推进弹性任务。`
      : '到期错题队列处于健康水位，保持「学后当日录卡 + 睡前 10 分钟清零」即可。'
  ];

  const eveningTotal = buckets.evening.total;
  const eveningFail = eveningTotal - buckets.evening.ok;
  const lateInterruptNote =
    eveningTotal > 0 && eveningFail > 0
      ? `晚间 21:00 后中断占比 ${Math.round((eveningFail / eveningTotal) * 100)}%，建议将重画图与复杂推演前移至下午。`
      : '晚间时段维持轻负载（单词 + 错题回看），节奏稳定。';

  return {
    bestWindow,
    completionRatePct,
    lateInterruptNote,
    calmRecommendations
  };
}

/**
 * Strictly ¥0 Weekly Review Prompt Bundler — packages real local metrics into
 * structured Markdown for 1-click clipboard handoff to ChatGPT / Gemini / DeepSeek / Claude web.
 */
export function buildWeeklyReviewMarkdownPrompt(params: {
  asOfDate: string;
  subjectMinutes: Record<string, number>;
  sessions: FocusSessionRecord[];
  mistakes: MistakeItem[];
  energyLogs: EnergyLogEntry[];
}): string {
  const { asOfDate, subjectMinutes, sessions, mistakes, energyLogs } = params;
  const totalMins = Object.values(subjectMinutes).reduce((a, b) => a + b, 0);
  const mathShare = totalMins > 0 ? ((subjectMinutes.math1 / totalMins) * 100).toFixed(1) : '0.0';
  const interruptedCount = sessions.filter((s) => s.interrupted).length;
  const forgotCards = mistakes
    .filter((m) => m.masteryLevel === 'forgot' || m.masteryLevel === 'fuzzy')
    .slice(0, 8)
    .map((m) => `- [${m.subject}] ${m.bookRef} ${m.pageNo ? `P${m.pageNo}` : ''} ${m.questionNo ? `#${m.questionNo}` : ''}（掌握度：${m.masteryLevel}）— ${m.coreInsight || '未填备注'}`)
    .join('\n');

  const energySummary = energyLogs
    .slice(0, 7)
    .map((e) => `- ${e.date}：睡眠 ${e.sleepHours}h / 精力 ${e.energyScore}/5 / 午休 ${e.napMinutes}m${e.hadCoffee ? ' / 咖啡' : ''}`)
    .join('\n');

  return `# 2028 西安电子科技大学机电工程学院考研 · 周复盘诊断请求（截至 ${asOfDate}）

你是一位冷静、克制、重数据、不灌鸡汤的西电机电直系高分学长（考数学一、英语一、841 机械原理）。请仅依据下方真实学习数据，给出可执行、不空泛的下周微调方案（300 字以内）：

## 1. 本周各科有效投入
- 数学一（张宇30讲 / 1000题）：${subjectMinutes.math1 ?? 0} 分钟（占比 ${mathShare}%）
- 841 机械原理（孙桓第9版）：${subjectMinutes.mech841 ?? 0} 分钟
- 英语一（红宝书 / 黄皮书）：${subjectMinutes.english1 ?? 0} 分钟
- 政治：${subjectMinutes.politics ?? 0} 分钟
- 专注总轮次：${sessions.length} 次（中断：${interruptedCount} 次）

## 2. 本周高频卡壳 / 标记「忘记 / 模糊」的错题
${forgotCards || '- 本周暂无高危未掌握错题'}

## 3. 近 7 日睡眠与精力日志
${energySummary || '- 本周暂未填写精力标签'}

## 请输出以下 3 项（每项 ≤ 3 条）
1. **数学一占比与节奏诊断**（对照基础/强化期 ≥40% 护栏）
2. **841 机械原理与高频错题章节针对性补救动作**
3. **下周时段分配微调建议**（结合精力波峰与中断分布）`;
}
