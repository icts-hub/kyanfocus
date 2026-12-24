import { useState } from 'react';
import { motion } from 'framer-motion';
import type { PhaseCode } from '@scheduler';
import { useKyanStore } from '../store/useKyanStore';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

const PHASES: Array<{ code: PhaseCode; label: string; range: string }> = [
  { code: 'foundation', label: '基础期', range: '2026.12 – 2027.06' },
  { code: 'intensive', label: '强化期', range: '2027.07 – 2027.09' },
  { code: 'past_papers', label: '真题期', range: '2027.10 – 2027.11' },
  { code: 'sprint', label: '冲刺期', range: '2027.12 – 12.19' }
];

export function PlannerView() {
  const store = useKyanStore();
  const schedule = store.getFullSchedule();
  const [phaseFilter, setPhaseFilter] = useState<PhaseCode>('foundation');

  const phaseDays = schedule.days.filter((d) => d.phaseCode === phaseFilter);

  return (
    <div className="kf-scroll flex h-full flex-1 flex-col gap-6 px-11 pb-10 pt-8">
      <header className="flex items-center justify-between">
        <div>
          <h1
            className="font-bold tracking-[-0.025em]"
            style={{ fontSize: 30, lineHeight: '36px', color: 'var(--kf-text-primary)' }}
          >
            361 天规划
          </h1>
          <p className="mt-1 text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
            张宇基础30讲/强化36讲/1000题 · 孙桓《机械原理》第9版 + 西电841真题 · 红宝书 + 黄皮书
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={() => store.openSheet('rollover')}
          className="rounded-full px-4 py-2 text-[13px] font-medium"
          style={{
            background: 'rgba(0, 122, 255, 0.11)',
            color: 'var(--kf-accent-blue)'
          }}
        >
          动态防雪崩顺延
        </motion.button>
      </header>

      {/* 4-Phase Segmented Switcher */}
      <div
        className="grid grid-cols-4 gap-2 rounded-[14px] p-1"
        style={{ background: 'var(--kf-fill-control)' }}
      >
        {PHASES.map((p) => {
          const active = phaseFilter === p.code;
          return (
            <button
              key={p.code}
              type="button"
              onClick={() => setPhaseFilter(p.code)}
              className="relative rounded-[10px] px-3 py-2 text-left transition-colors"
              style={{
                background: active ? 'var(--kf-bg-card)' : 'transparent',
                boxShadow: active ? 'var(--kf-shadow-segmented)' : 'none'
              }}
            >
              <div
                className="text-[13px] font-medium"
                style={{ color: active ? 'var(--kf-text-primary)' : 'var(--kf-text-secondary)' }}
              >
                {p.label}
              </div>
              <div className="kf-tabular text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                {p.range}
              </div>
            </button>
          );
        })}
      </div>

      {/* Day-by-Day Cards */}
      <div className="flex flex-col gap-2.5">
        {phaseDays.slice(0, 28).map((day) => {
          const core = day.tasks.filter((t) => t.tier === 'core');
          const isSelected = day.date === store.selectedDate;
          const isDeLoaded = day.overloadMode !== 'normal';

          return (
            <div
              key={day.date}
              className="kf-surface-card flex items-center justify-between gap-4 px-5 py-3.5"
              style={{
                borderColor: isSelected ? 'var(--kf-accent-blue)' : undefined
              }}
            >
              <div
                className="min-w-0 flex-1 cursor-pointer"
                onClick={() => {
                  store.setSelectedDate(day.date);
                  store.setActiveTab('today');
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="kf-tabular text-[14px] font-medium"
                    style={{ color: 'var(--kf-text-primary)' }}
                  >
                    {day.date}
                  </span>
                  <span className="kf-tabular text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    Day {day.dayIndex} · 距初试 {day.daysUntilExam}d
                  </span>
                  {isDeLoaded && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px]"
                      style={{ background: 'rgba(0, 122, 255, 0.10)', color: 'var(--kf-accent-blue)' }}
                    >
                      {day.overloadMode === 'exam_week' ? '期末周保底' : '满课降载'}
                    </span>
                  )}
                </div>
                <div className="mt-1 truncate text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                  {core.map((c) => c.title.split(' · ')[0]).join('  /  ')}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    store.toggleOverloadMode(
                      day.date,
                      day.overloadMode === 'normal'
                        ? 'exam_week'
                        : day.overloadMode === 'exam_week'
                        ? 'full_lab'
                        : 'normal'
                    )
                  }
                  className="rounded-full px-3 py-1 text-[12px]"
                  style={{
                    background: 'var(--kf-fill-control)',
                    color: 'var(--kf-text-secondary)'
                  }}
                >
                  {day.overloadMode === 'normal'
                    ? '标记降载'
                    : day.overloadMode === 'exam_week'
                    ? '切满课日'
                    : '恢复标准'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    store.setSelectedDate(day.date);
                    store.setActiveTab('today');
                  }}
                  className="rounded-full px-3 py-1 text-[12px] font-medium"
                  style={{
                    background: 'rgba(0, 122, 255, 0.11)',
                    color: 'var(--kf-accent-blue)'
                  }}
                >
                  进入该日
                </button>
              </div>
            </div>
          );
        })}
        <div className="py-2 text-center text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
          当前展示本阶段前 28 天（共 {phaseDays.length} 天），可在「今日 → 热力图」点击 361 天任意日期直达
        </div>
      </div>
    </div>
  );
}
