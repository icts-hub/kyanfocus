import { evaluateDayStatus } from '@scheduler';
import { useKyanStore } from '../store/useKyanStore';

/**
 * 361-Day GitHub-style Kaoyan Annual Study Heatmap
 * Uses unified monochrome cool-blue intensity ramp + irreversible red dot on abandoned/streak-break days.
 */
export function HeatmapView() {
  const store = useKyanStore();
  const schedule = store.getFullSchedule();
  const { sessions, setSelectedDate, setTodaySubTab } = store;

  const redMarkDates = new Set(
    sessions.filter((s) => s.hasRedMark).map((s) => s.planDate)
  );

  // Group 361 days into 52 columns x 7 rows
  const cells = schedule.days.map((day) => {
    const totalActual =
      day.actualMinutes.math1 +
      day.actualMinutes.mech841 +
      day.actualMinutes.english1 +
      day.actualMinutes.politics;
    const status = evaluateDayStatus(day);
    const hasRed = redMarkDates.has(day.date);
    const isShelved = Boolean(day.isShelved || status.isShelved);

    let level = 0;
    if (totalActual > 0) level = 1;
    if (totalActual >= 120) level = 2;
    if (totalActual >= 240) level = 3;
    if (status.passingLineMet || totalActual >= 300) level = 4;

    return { date: day.date, phaseName: day.phaseName, totalActual, level, hasRed, isShelved, passing: status.passingLineMet };
  });

  const levelBg = (lvl: number, hasRed: boolean, isShelved = false) => {
    if (hasRed) return 'var(--kf-accent-red)';
    if (isShelved) return 'transparent';
    if (lvl === 0) return 'var(--kf-fill-control)';
    if (lvl === 1) return 'rgba(0, 122, 255, 0.22)';
    if (lvl === 2) return 'rgba(0, 122, 255, 0.45)';
    if (lvl === 3) return 'rgba(0, 122, 255, 0.72)';
    return 'var(--kf-accent-blue)';
  };

  const litDays = cells.filter((c) => c.level > 0 && !c.hasRed).length;

  return (
    <div className="kf-surface-card flex flex-col gap-5 px-6 py-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
            {schedule.totalStudyDays} 天年度热力图
          </div>
          <div className="text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
            {schedule.days[0]?.date} 至 {schedule.days[schedule.days.length - 1]?.date} · 仅当主科达标 + 外语打卡 + 到期错题清零时完全点亮
          </div>
        </div>
        <div className="kf-tabular text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
          已点亮 {litDays} / {schedule.totalStudyDays} 天
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div
          className="grid gap-[3px]"
          style={{
            gridAutoFlow: 'column',
            gridTemplateRows: 'repeat(7, 12px)',
            width: 'max-content'
          }}
        >
          {cells.map((c) => (
            <button
              key={c.date}
              type="button"
              onClick={() => {
                setSelectedDate(c.date);
                setTodaySubTab('tasks');
              }}
              title={`${c.date}（${c.phaseName}）· ${c.isShelved ? '已搁置休战（非断签）' : `有效学习 ${c.totalActual}m`}${c.hasRed ? ' · 含中断红标' : c.passing ? ' · 及格线已点亮' : ''}`}
              className="h-3 w-3 rounded-[3px] transition-transform hover:scale-125"
              style={{
                background: levelBg(c.level, c.hasRed, c.isShelved),
                border: c.isShelved ? '1px dashed var(--kf-separator)' : undefined
              }}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
        <span>点击任意格子可直达该日学习面板</span>
        <div className="flex items-center gap-2">
          <span>少</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <span
              key={l}
              className="h-2.5 w-2.5 rounded-[2px]"
              style={{ background: levelBg(l, false) }}
            />
          ))}
          <span>满环</span>
          <span className="ml-2 h-2.5 w-2.5 rounded-[2px]" style={{ background: 'var(--kf-accent-red)' }} />
          <span>红标留痕</span>
        </div>
      </div>
    </div>
  );
}
