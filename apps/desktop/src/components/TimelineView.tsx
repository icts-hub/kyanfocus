import { useKyanStore } from '../store/useKyanStore';

const SUBJECT_LABEL: Record<string, string> = {
  math1: '数学一',
  mech841: '841 机械原理',
  english1: '英语一',
  politics: '政治'
};

const SUBJECT_TONE: Record<string, string> = {
  math1: 'var(--kf-ring-outer)',
  mech841: 'var(--kf-ring-middle)',
  english1: 'var(--kf-ring-inner)',
  politics: 'var(--kf-text-secondary)'
};

export function TimelineView({ selectedDate }: { selectedDate: string }) {
  const { sessions } = useKyanStore();
  const daySessions = sessions
    .filter((s) => s.planDate === selectedDate)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));

  const hours = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24];

  return (
    <div className="flex flex-col gap-5">
      {/* YPT-style 24-hour Horizontal Subject Bar */}
      <div className="kf-surface-card flex flex-col gap-4 px-6 py-5">
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
            24 小时科目时间轴 · {selectedDate}
          </span>
          <span className="kf-tabular text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
            共 {daySessions.length} 段专注记录
          </span>
        </div>

        <div className="relative h-10 w-full overflow-hidden rounded-[10px]" style={{ background: 'var(--kf-fill-control)' }}>
          {daySessions.map((s) => {
            const start = new Date(s.startedAt);
            const startMin = start.getHours() * 60 + start.getMinutes();
            const durMin = Math.max(12, Math.round(s.actualSeconds / 60));
            const leftPct = Math.max(0, Math.min(98, ((startMin - 360) / (18 * 60)) * 100));
            const widthPct = Math.max(1.5, Math.min(100 - leftPct, (durMin / (18 * 60)) * 100));
            return (
              <div
                key={s.id}
                title={`${SUBJECT_LABEL[s.subject]} · ${durMin}m · ${s.taskTitle}${s.hasRedMark ? '（中途放弃红标）' : ''}`}
                className="absolute bottom-1 top-1 rounded-[6px]"
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  background: s.hasRedMark ? 'var(--kf-accent-red)' : SUBJECT_TONE[s.subject]
                }}
              />
            );
          })}
        </div>

        <div className="kf-tabular flex justify-between text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
          {hours.map((h) => (
            <span key={h}>{String(h).padStart(2, '0')}:00</span>
          ))}
        </div>
      </div>

      {/* Detailed Session Log with Permanent Loss-Aversion Red Marks */}
      <div className="kf-surface-card overflow-hidden py-1">
        {daySessions.length === 0 ? (
          <div className="px-6 py-8 text-center text-[13px]" style={{ color: 'var(--kf-text-tertiary)' }}>
            当日暂无专注记录，点击任务列表即可开始计时。
          </div>
        ) : (
          daySessions.map((s, idx) => {
            const start = new Date(s.startedAt);
            const hhmm = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`;
            const mins = Math.max(1, Math.round(s.actualSeconds / 60));
            return (
              <div key={s.id}>
                <div className="flex items-center gap-3.5 px-5 py-3.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      background: s.hasRedMark ? 'var(--kf-accent-red)' : SUBJECT_TONE[s.subject]
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                      {s.taskTitle}
                    </div>
                    <div className="text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                      {SUBJECT_LABEL[s.subject]} · {s.mode === 'micro_start_10m' ? '10 分钟微启动' : '标准专注'}
                      {s.hasRedMark && (
                        <span style={{ color: 'var(--kf-accent-red)' }}>
                          {' '}· 中途放弃红标{s.abandonReason ? `（${s.abandonReason}）` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="kf-tabular text-right text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                    <div>{hhmm}</div>
                    <div style={{ color: 'var(--kf-text-tertiary)' }}>{mins}m</div>
                  </div>
                </div>
                {idx < daySessions.length - 1 && (
                  <div className="pl-10">
                    <div className="kf-hairline w-full" />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
