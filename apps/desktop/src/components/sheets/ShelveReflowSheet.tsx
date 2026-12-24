import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { addDays, diffDays, previewShelveReflow } from '@scheduler';
import { useKyanStore, computeDashboardMetrics } from '../../store/useKyanStore';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

const QUICK_DAYS = [3, 5, 7, 14] as const;
const QUICK_REASONS = ['暂时没空先搁置', '本科课业/作业忙', '实验/项目周', '阶段休整'] as const;

export function ShelveReflowSheet() {
  const store = useKyanStore();
  const {
    activeSheet,
    closeSheet,
    selectedDate,
    activeSyllabus,
    shelvedRanges,
    overloadDates,
    mistakes,
    shelveAndReflow,
    archiveGapAndReflowToday,
    resumeEarlyFromDate
  } = store;

  const { dayPlan, shelvedGap } = computeDashboardMetrics(store);
  const [mode, setMode] = useState<'shelve' | 'resume'>(
    shelvedGap.hasGap ? 'resume' : 'shelve'
  );
  const [resumeDate, setResumeDate] = useState<string>(() => addDays(selectedDate, 7));
  const [reason, setReason] = useState<string>(QUICK_REASONS[0]);
  const [customGapStart, setCustomGapStart] = useState<string>(
    () => shelvedGap.gapStartDate ?? addDays(selectedDate, -5)
  );

  // Keep default resumeDate synced whenever selectedDate changes & resumeDate <= selectedDate
  const effectiveResumeDate =
    diffDays(selectedDate, resumeDate) >= 1 ? resumeDate : addDays(selectedDate, 7);

  const preview = useMemo(() => {
    return previewShelveReflow(activeSyllabus as unknown as Record<string, unknown>, {
      shelveStartDate: selectedDate,
      resumeDate: effectiveResumeDate,
      existingShelvedRanges: shelvedRanges,
      overloadDates,
      mistakeCards: mistakes,
      autoCalendar: true,
      reason
    });
  }, [activeSyllabus, selectedDate, effectiveResumeDate, shelvedRanges, overloadDates, mistakes, reason]);

  const effectiveGapStart = shelvedGap.hasGap
    ? shelvedGap.gapStartDate!
    : diffDays(customGapStart, selectedDate) >= 1
    ? customGapStart
    : addDays(selectedDate, -3);

  const gapDaysCount = Math.max(1, diffDays(effectiveGapStart, selectedDate));

  const resumeCoreTasks = preview.resumeDayPreview.tasks.filter((t) => t.tier === 'core');

  return (
    <BottomSheet
      open={activeSheet === 'shelve'}
      title="搁置任务与择日重排"
      subtitle="暂时没空就先体面搁置；回来时零欠账、无红标，直接按新日期重算全部剩余计划"
      onClose={closeSheet}
    >
      <div className="flex flex-col gap-4">
        {/* Monochrome Segmented Switch */}
        <div
          className="grid grid-cols-2 rounded-full p-[3px]"
          style={{ background: 'var(--kf-fill-control)' }}
        >
          {(
            [
              ['shelve', '先搁置几天，到期重排'],
              ['resume', '已搁置几天，今天重启']
            ] as const
          ).map(([key, label]) => {
            const active = mode === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className="rounded-full py-1.5 text-[12px] transition-colors"
                style={
                  active
                    ? {
                        background: 'var(--kf-bg-elevated)',
                        color: 'var(--kf-text-primary)',
                        fontWeight: 500,
                        boxShadow: 'var(--kf-shadow-segmented)'
                      }
                    : { color: 'var(--kf-text-secondary)' }
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        {mode === 'shelve' ? (
          <>
            {/* Quick Shelve Duration Pills + Custom Resume Date */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[12px]">
                <span style={{ color: 'var(--kf-text-secondary)' }}>选择搁置天数或恢复日期</span>
                <span className="kf-tabular" style={{ color: 'var(--kf-text-tertiary)' }}>
                  从 {selectedDate} 起休战
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {QUICK_DAYS.map((d) => {
                  const target = addDays(selectedDate, d);
                  const active = effectiveResumeDate === target;
                  return (
                    <motion.button
                      key={d}
                      type="button"
                      whileTap={TAP_FEEDBACK}
                      transition={IOS_SPRING}
                      onClick={() => setResumeDate(target)}
                      className="kf-tabular rounded-full px-3.5 py-1.5 text-[12px]"
                      style={
                        active
                          ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF', fontWeight: 500 }
                          : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                      }
                    >
                      搁置 {d} 天
                    </motion.button>
                  );
                })}
                <input
                  type="date"
                  value={effectiveResumeDate}
                  min={addDays(selectedDate, 1)}
                  max="2027-12-10"
                  onChange={(e) => e.target.value && setResumeDate(e.target.value)}
                  className="kf-tabular ml-auto rounded-full px-3 py-1.5 text-[12px] outline-none"
                  style={{
                    background: 'var(--kf-fill-control)',
                    color: 'var(--kf-text-primary)'
                  }}
                />
              </div>
            </div>

            {/* Optional Reason Chips */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((r) => {
                const active = reason === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    className="rounded-full px-3 py-1 text-[11px] transition-colors"
                    style={
                      active
                        ? {
                            background: 'rgba(0, 122, 255, 0.11)',
                            color: 'var(--kf-accent-blue)',
                            fontWeight: 500
                          }
                        : {
                            background: 'var(--kf-fill-control)',
                            color: 'var(--kf-text-tertiary)'
                          }
                    }
                  >
                    {r}
                  </button>
                );
              })}
            </div>

            {/* Live Reflow Preview Card */}
            <div
              className="kf-surface-card flex flex-col gap-2.5 p-4"
              style={{ borderColor: 'var(--kf-separator)' }}
            >
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  重排推演预览
                </span>
                <span className="kf-tabular" style={{ color: 'var(--kf-accent-blue)' }}>
                  搁置 {preview.addedShelvedDays} 天 · 0 欠账
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[12px]">
                <div className="rounded-[10px] p-2.5" style={{ background: 'var(--kf-fill-control)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    休战截止
                  </div>
                  <div className="kf-tabular mt-0.5 font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                    {preview.shelveEndDate}
                  </div>
                </div>
                <div className="rounded-[10px] p-2.5" style={{ background: 'var(--kf-fill-control)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    自动重启日
                  </div>
                  <div className="kf-tabular mt-0.5 font-medium" style={{ color: 'var(--kf-accent-blue)' }}>
                    {preview.resumeDate}
                  </div>
                </div>
                <div className="rounded-[10px] p-2.5" style={{ background: 'var(--kf-fill-control)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    日均配额微调
                  </div>
                  <div className="kf-tabular mt-0.5 font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                    {preview.dailyDeltaMinutes > 0 ? `+${preview.dailyDeltaMinutes}m/天` : '保持标准'}
                  </div>
                </div>
              </div>

              <div className="mt-1 flex flex-col gap-1">
                <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                  {preview.resumeDate} 恢复当日将无缝接续（剩余 {preview.remainingActiveStudyDays} 个有效日，不丢任何章节）：
                </div>
                {resumeCoreTasks.slice(0, 3).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 text-[12px]"
                    style={{ color: 'var(--kf-text-secondary)' }}
                  >
                    <span className="truncate">· {t.title}</span>
                    <span className="kf-tabular shrink-0 text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                      {t.estimatedMinutes}m
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={() =>
                shelveAndReflow({
                  shelveStartDate: selectedDate,
                  resumeDate: effectiveResumeDate,
                  reason
                })
              }
              className="w-full rounded-[12px] py-2.5 text-[14px] font-medium text-white"
              style={{ background: 'var(--kf-accent-blue)' }}
            >
              确认搁置 {preview.addedShelvedDays} 天，从 {preview.resumeDate} 重新排程
            </motion.button>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            {dayPlan.isShelved && (
              <div className="kf-surface-card flex flex-col gap-2 p-4">
                <div className="text-[14px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  今日原本处于搁置休战期
                </div>
                <div className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                  如果你今天已经有空，可以直接取消今日及之后的搁置窗口，立刻从 {selectedDate} 恢复全盘排程。
                </div>
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  transition={IOS_SPRING}
                  onClick={() => resumeEarlyFromDate(selectedDate)}
                  className="mt-1 w-full rounded-[10px] py-2 text-[13px] font-medium text-white"
                  style={{ background: 'var(--kf-accent-blue)' }}
                >
                  提前到今日（{selectedDate}）恢复学习并重排
                </motion.button>
              </div>
            )}

            <div className="kf-surface-card flex flex-col gap-2.5 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  {shelvedGap.hasGap
                    ? `自动检测到连续搁置 ${shelvedGap.idleDays} 天`
                    : '将过去未学日期归档为搁置期，从今日重启'}
                </span>
                <span className="kf-tabular text-[12px]" style={{ color: 'var(--kf-accent-blue)' }}>
                  共 {gapDaysCount} 天
                </span>
              </div>

              <p className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                把 {effectiveGapStart} 至 {addDays(selectedDate, -1)} 标记为休战搁置期，彻底清空堆积的逾期任务与落后红标，将全部未学章节从今日（{selectedDate}）起按剩余考期重新均匀安排。
              </p>

              {!shelvedGap.hasGap && (
                <div className="flex items-center justify-between gap-2 pt-1 text-[12px]">
                  <span style={{ color: 'var(--kf-text-tertiary)' }}>搁置起始日期：</span>
                  <input
                    type="date"
                    value={effectiveGapStart}
                    min="2026-12-24"
                    max={addDays(selectedDate, -1)}
                    onChange={(e) => e.target.value && setCustomGapStart(e.target.value)}
                    className="kf-tabular rounded-full px-3 py-1 text-[12px] outline-none"
                    style={{
                      background: 'var(--kf-fill-control)',
                      color: 'var(--kf-text-primary)'
                    }}
                  />
                </div>
              )}

              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                transition={IOS_SPRING}
                onClick={() => archiveGapAndReflowToday(effectiveGapStart, selectedDate)}
                className="mt-1 w-full rounded-[12px] py-2.5 text-[14px] font-medium text-white"
                style={{ background: 'var(--kf-accent-blue)' }}
              >
                归档这 {gapDaysCount} 天为搁置期，从今日零负担重排
              </motion.button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
