import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, ExternalLink, PenLine } from 'lucide-react';
import {
  buildWeeklyScoreCheckup,
  computeWeaknessHeatmap,
  type HeatmapTopicStatus
} from '@scheduler';
import { useKyanStore } from '../store/useKyanStore';
import { generateLocalInsights } from '../lib/localInsights';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

function statusDotColor(status: HeatmapTopicStatus['status']): string {
  if (status === 'red') return 'var(--kf-accent-red)';
  if (status === 'yellow') return 'var(--kf-accent-amber)';
  if (status === 'green') return 'var(--kf-accent-blue)';
  return 'var(--kf-separator)';
}

export function ReviewView() {
  const store = useKyanStore();
  const {
    selectedDate,
    sessions,
    energyLogs,
    mistakes,
    violations,
    mockExamLogs,
    feynmanNotes,
    saveEnergyLog,
    openSheet,
    webAiUrl,
    showToast
  } = store;

  const existing = energyLogs.find((e) => e.date === selectedDate);
  const [sleepHours, setSleepHours] = useState(existing?.sleepHours ?? 7.5);
  const [energyScore, setEnergyScore] = useState(existing?.energyScore ?? 4);
  const [napMinutes, setNapMinutes] = useState(existing?.napMinutes ?? 25);
  const [hadCoffee, setHadCoffee] = useState(existing?.hadCoffee ?? true);
  const [note, setNote] = useState(existing?.note ?? '');
  const [heatmapSubject, setHeatmapSubject] = useState<'math1' | 'mech841'>('math1');

  const insights = useMemo(
    () => generateLocalInsights(sessions, energyLogs, mistakes),
    [sessions, energyLogs, mistakes]
  );

  const heatmap = useMemo(
    () => computeWeaknessHeatmap(mistakes, sessions, mockExamLogs),
    [mistakes, sessions, mockExamLogs]
  );

  const checkup = useMemo(
    () =>
      buildWeeklyScoreCheckup({
        asOfDate: selectedDate,
        sessions: sessions as unknown as Array<Record<string, unknown>>,
        mistakes: mistakes as unknown as Array<Record<string, unknown>>,
        mockResults: mockExamLogs as unknown as Array<Record<string, unknown>>,
        feynmanNotes,
        energyLogs
      }),
    [selectedDate, sessions, mistakes, mockExamLogs, feynmanNotes, energyLogs]
  );

  const filteredHeatmap = useMemo(
    () => heatmap.filter((h) => h.subject === heatmapSubject),
    [heatmap, heatmapSubject]
  );

  const handleSave = () => {
    saveEnergyLog({
      date: selectedDate,
      sleepHours,
      sleepQuality: energyScore,
      energyScore,
      hadCoffee,
      napMinutes,
      note
    });
  };

  const handleBundleWeeklyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(checkup.prompt);
      showToast('已复制 400 分周体检 Prompt');
    } catch {
      showToast('已生成周体检 Prompt');
    }
    if (webAiUrl) {
      window.open(webAiUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const ratio = checkup.lecturePractice;

  return (
    <div className="kf-scroll flex h-full flex-1 flex-col gap-5 px-11 pb-10 pt-14">
      <header className="flex items-center justify-between">
        <h1
          className="font-bold tracking-[-0.025em]"
          style={{ fontSize: 30, lineHeight: '36px', color: 'var(--kf-text-primary)' }}
        >
          复盘与考纲诊断
        </h1>

        <div className="flex items-center gap-2.5">
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => openSheet('feynman')}
            className="flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px]"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          >
            <PenLine className="h-3.5 w-3.5" />
            <span>60s 费曼收尾</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => void handleBundleWeeklyPrompt()}
            className="flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium text-white"
            style={{ background: 'var(--kf-accent-blue)' }}
          >
            <Copy className="h-3.5 w-3.5" />
            <span>400 分体检 Prompt</span>
            <ExternalLink className="h-3 w-3 opacity-80" />
          </motion.button>
        </div>
      </header>

      {/* 1:2 Lecture vs Practice Anti-Pseudo-Diligence Bar + Syllabus Weakness Heatmap */}
      <section className="kf-surface-card flex flex-col gap-4 px-6 py-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
              考纲薄弱热力矩阵
            </span>
            <span
              className="kf-tabular rounded-full px-2.5 py-0.5 text-[11px]"
              style={
                ratio.triggered
                  ? { background: 'rgba(255, 59, 48, 0.1)', color: 'var(--kf-accent-red)', fontWeight: 500 }
                  : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
              }
            >
              {ratio.headline}
            </span>
          </div>

          <div
            className="grid grid-cols-2 rounded-full p-[3px]"
            style={{ width: 164, height: 30, background: 'var(--kf-fill-control)' }}
          >
            {(
              [
                ['math1', '数学一'],
                ['mech841', '841 机原']
              ] as const
            ).map(([key, lbl]) => (
              <button
                key={key}
                type="button"
                onClick={() => setHeatmapSubject(key)}
                className="rounded-full text-[12px]"
                style={{
                  background: heatmapSubject === key ? 'var(--kf-bg-elevated)' : 'transparent',
                  color: heatmapSubject === key ? 'var(--kf-text-primary)' : 'var(--kf-text-secondary)',
                  fontWeight: heatmapSubject === key ? 500 : 400
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2.5">
          {filteredHeatmap.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-1 rounded-[12px] px-3.5 py-2.5"
              style={{ background: 'var(--kf-fill-control)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 truncate">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: statusDotColor(item.status) }}
                  />
                  <span className="truncate text-[12px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                    {item.title}
                  </span>
                </div>
                <span className="kf-tabular shrink-0 text-[10px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                  {item.weightPct}%
                </span>
              </div>
              <div className="kf-tabular flex items-center justify-between text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                <span>{item.practiceMinutes}m</span>
                <span>
                  {item.forgotCount > 0
                    ? `忘 ${item.forgotCount}`
                    : item.fuzzyCount > 0
                    ? `糊 ${item.fuzzyCount}`
                    : item.status === 'green'
                    ? '稳健'
                    : '待练'}
                </span>
              </div>
            </div>
          ))}
        </div>

        {mockExamLogs.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
            <span style={{ color: 'var(--kf-text-tertiary)' }}>近期模考：</span>
            {mockExamLogs.slice(0, 3).map((m) => (
              <span
                key={m.id}
                className="kf-tabular rounded-full px-2.5 py-0.5 text-[11px]"
                style={{ background: 'var(--kf-fill-control)' }}
              >
                {m.title} {m.score}/{m.totalScore}
                {m.overtimeMinutes > 0 ? ` (+${m.overtimeMinutes}m)` : ''}
              </span>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-5">
        {/* Left: Daily Energy Log & Reflection */}
        <section className="kf-surface-card flex flex-col gap-4 px-6 py-5">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
              晚间日结 · {selectedDate}
            </span>
            <span className="text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
              高频错因：{checkup.topErrorCause}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
              <span>睡眠（小时）</span>
              <input
                type="number"
                step="0.5"
                min="3"
                max="12"
                value={sleepHours}
                onChange={(e) => setSleepHours(Number(e.target.value))}
                className="kf-tabular rounded-[10px] px-3 py-2 text-[14px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
              <span>午休（分钟）</span>
              <input
                type="number"
                step="5"
                min="0"
                max="120"
                value={napMinutes}
                onChange={(e) => setNapMinutes(Number(e.target.value))}
                className="kf-tabular rounded-[10px] px-3 py-2 text-[14px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[1, 2, 3, 4, 5].map((score) => (
              <button
                key={score}
                type="button"
                onClick={() => setEnergyScore(score)}
                className="kf-tabular rounded-full px-3 py-1 text-[12px]"
                style={
                  energyScore === score
                    ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                    : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                }
              >
                精力 {score}/5
              </button>
            ))}
            <button
              type="button"
              onClick={() => setHadCoffee(!hadCoffee)}
              className="rounded-full px-3 py-1 text-[12px]"
              style={
                hadCoffee
                  ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                  : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
              }
            >
              {hadCoffee ? '咖啡 ✓' : '无咖啡'}
            </button>
          </div>

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="复盘备注"
            className="resize-none rounded-[12px] p-3 text-[13px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={handleSave}
            className="self-end rounded-full px-5 py-2 text-[13px] font-medium text-white"
            style={{ background: 'var(--kf-accent-blue)' }}
          >
            保存日结
          </motion.button>
        </section>

        {/* Right: Calm Local 14-Day Diagnostics */}
        <section className="kf-surface-card flex flex-col gap-4 px-6 py-5">
          <div className="text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
            精力波峰与节奏诊断
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[12px] px-4 py-3" style={{ background: 'var(--kf-fill-control)' }}>
              <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                最佳窗口
              </div>
              <div className="kf-tabular mt-1 text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                {insights.bestWindow}
              </div>
            </div>
            <div className="rounded-[12px] px-4 py-3" style={{ background: 'var(--kf-fill-control)' }}>
              <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                专注达成率
              </div>
              <div className="kf-tabular mt-1 text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                {insights.completionRatePct}%
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
            {insights.calmRecommendations.slice(0, 2).map((line, i) => (
              <div key={i} className="leading-relaxed">
                · {line}
              </div>
            ))}
          </div>

          {violations.length > 0 && (
            <>
              <div className="kf-hairline w-full" />
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium" style={{ color: 'var(--kf-accent-red)' }}>
                    放弃留痕
                  </span>
                  <span className="kf-tabular text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    {violations.length} 条
                  </span>
                </div>
                {violations.slice(0, 2).map((v) => (
                  <div
                    key={v.id}
                    className="rounded-[10px] px-3 py-2 text-[12px]"
                    style={{ background: 'rgba(255, 59, 48, 0.07)', color: 'var(--kf-text-secondary)' }}
                  >
                    <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--kf-accent-red)' }}>
                      <span>{v.planDate} · {v.offenderProcess || '专注锁'}</span>
                    </div>
                    <div className="mt-0.5 truncate">{v.abandonReason}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
