import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { FolderInput } from 'lucide-react';
import { useKyanStore } from '../store/useKyanStore';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

export function PlannerView() {
  const store = useKyanStore();
  const schedule = store.getFullSchedule();
  const planName = store.activeSyllabus?.planName || store.activeSyllabus?.profile?.targetUniversity || '自定义备考计划';

  // Dynamically extract every YYYY-MM covered by the active imported or built-in plan
  const months = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const d of schedule.days) {
      const ym = d.date.slice(0, 7);
      if (!seen.has(ym)) {
        seen.add(ym);
        list.push(ym);
      }
    }
    return list;
  }, [schedule.days]);

  const defaultMonth = months.includes(store.selectedDate.slice(0, 7))
    ? store.selectedDate.slice(0, 7)
    : months[0] ?? '2026-12';
  const [activeMonth, setActiveMonth] = useState<string>(defaultMonth);

  useEffect(() => {
    if (!months.includes(activeMonth) && months.length > 0) {
      setActiveMonth(defaultMonth);
    }
  }, [months, activeMonth, defaultMonth]);

  const monthDays = useMemo(
    () => schedule.days.filter((d) => d.date.startsWith(activeMonth)),
    [schedule.days, activeMonth]
  );

  return (
    <div className="kf-scroll flex h-full flex-1 flex-col gap-5 px-11 pb-10 pt-14">
      <header className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1
            className="font-bold tracking-[-0.025em]"
            style={{ fontSize: 30, lineHeight: '36px', color: 'var(--kf-text-primary)' }}
          >
            {schedule.totalStudyDays} 天自动规划
          </h1>
          <p className="mt-1 truncate text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
            当前方案：{planName} · 系统按日期全自动编排（支持导入任意院校/专业计划并双端同步）
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => store.openSheet('planImport')}
            className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium"
            style={{
              background: 'rgba(0, 122, 255, 0.11)',
              color: 'var(--kf-accent-blue)'
            }}
          >
            <FolderInput className="h-3.5 w-3.5" />
            <span>导入 / 切换计划</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => store.syncToTodayAndAutoHeal(true)}
            className="rounded-full px-4 py-1.5 text-[12px] font-medium text-white"
            style={{ background: 'var(--kf-accent-blue)' }}
          >
            回到今日自动托管
          </motion.button>
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => store.openSheet('shelve')}
            className="rounded-full px-3.5 py-1.5 text-[12px]"
            style={{
              background: 'var(--kf-fill-control)',
              color: 'var(--kf-text-secondary)'
            }}
          >
            搁置 / 择日重排
          </motion.button>
        </div>
      </header>

      {/* Dynamic Months Strip covering exact imported span */}
      <div className="flex flex-wrap gap-1.5">
        {months.map((m) => {
          const active = activeMonth === m;
          const label = `${m.slice(2, 4)}.${m.slice(5, 7)}`;
          return (
            <button
              key={m}
              type="button"
              onClick={() => setActiveMonth(m)}
              className="kf-tabular rounded-full px-3 py-1 text-[12px] transition-colors"
              style={
                active
                  ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF', fontWeight: 500 }
                  : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
              }
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Exact Day-by-Day Auto-Generated Schedule for Selected Month */}
      <div className="flex flex-col gap-2">
        {monthDays.map((day) => {
          const core = day.tasks.filter((t) => t.tier === 'core');
          const totalMins =
            day.targetMinutes.math1 +
            day.targetMinutes.mech841 +
            day.targetMinutes.english1 +
            day.targetMinutes.politics;
          const isSelected = day.date === store.selectedDate;
          const isShelved = Boolean(day.isShelved || day.overloadMode === 'shelved');
          const isDeLoaded = !isShelved && day.overloadMode !== 'normal';

          return (
            <div
              key={day.date}
              className="kf-surface-card flex items-center justify-between gap-4 px-5 py-3.5"
              style={{
                borderColor: isSelected ? 'var(--kf-accent-blue)' : undefined,
                opacity: isShelved ? 0.72 : 1
              }}
            >
              <div
                className="min-w-0 flex-1 cursor-pointer"
                onClick={() => {
                  store.setSelectedDate(day.date);
                  store.setActiveTab('today');
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="kf-tabular text-[14px] font-medium"
                    style={{ color: 'var(--kf-text-primary)' }}
                  >
                    {day.date}
                  </span>
                  <span className="kf-tabular text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    {day.phaseName} · Day {day.dayIndex} · {isShelved ? '休战 0m' : `共 ${totalMins}m`}
                  </span>
                  {day.calendarTag && day.calendarTag !== '工作日标准节奏' && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px]"
                      style={
                        isDeLoaded || isShelved
                          ? { background: 'rgba(0, 122, 255, 0.10)', color: 'var(--kf-accent-blue)' }
                          : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                      }
                    >
                      {day.calendarTag}
                    </span>
                  )}
                  {day.todayMilestone && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                      style={{ background: 'rgba(0, 122, 255, 0.14)', color: 'var(--kf-accent-blue)' }}
                    >
                      {day.todayMilestone.title}
                    </span>
                  )}
                </div>
                <div className="mt-1 truncate text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                  {isShelved
                    ? `已搁置休战 · 0 任务、无红标（将于 ${day.shelvedResumeDate ?? '恢复日'} 自动接续重排）`
                    : core.map((c) => c.title).join('  ·  ')}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {isShelved ? (
                  <button
                    type="button"
                    onClick={() => store.resumeEarlyFromDate(day.date)}
                    className="rounded-full px-3 py-1 text-[12px] font-medium"
                    style={{
                      background: 'rgba(0, 122, 255, 0.11)',
                      color: 'var(--kf-accent-blue)'
                    }}
                  >
                    从此日恢复
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        store.toggleOverloadMode(
                          day.date,
                          day.overloadMode === 'normal' ? 'exam_week' : 'normal'
                        )
                      }
                      className="rounded-full px-3 py-1 text-[12px]"
                      style={{
                        background: 'var(--kf-fill-control)',
                        color: 'var(--kf-text-secondary)'
                      }}
                    >
                      {isDeLoaded ? '改回标准' : '切保底'}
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
                      执行该日
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
