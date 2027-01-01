import { Pause, Play, Check, Maximize2, ShieldCheck } from 'lucide-react';
import { useKyanStore } from '../store/useKyanStore';

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

interface MiniFloatingPillProps {
  onExitMiniMode: () => void;
}

/**
 * Always-on-Top Windows 11 Desktop Floating Dynamic Island (456x68).
 * Stays cleanly at the top center above PotPlayer / Bilibili / PDF while watching online lectures!
 */
export function MiniFloatingPill({ onExitMiniMode }: MiniFloatingPillProps) {
  const {
    activeFocus,
    breakCountdownSeconds,
    guardConfig,
    updateGuardConfig,
    togglePauseFocus,
    finishFocus,
    getSubjectNames,
    showToast
  } = useKyanStore();

  const subjectNames = getSubjectNames();
  const remaining = activeFocus
    ? Math.max(0, activeFocus.plannedSeconds - activeFocus.elapsedSeconds)
    : breakCountdownSeconds;

  return (
    <div
      data-tauri-drag-region
      className="flex h-full w-full items-center justify-between gap-3 px-4 text-white"
      style={{
        background: '#0F0F12',
        border: '1px solid rgba(255,255,255,0.12)'
      }}
    >
      <div data-tauri-drag-region className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ background: activeFocus ? '#0A84FF' : '#8E8E93' }}
        />
        <div data-tauri-drag-region className="min-w-0 flex-1">
          <div className="truncate text-[12px] font-medium text-[#F5F5F7]">
            {activeFocus
              ? `${subjectNames[activeFocus.subject]} · ${activeFocus.taskTitle}`
              : breakCountdownSeconds > 0
              ? '专注完成 · 休息倒计时'
              : 'KyanFocus 悬浮待命 · 按 Alt+M 展开'}
          </div>
          <div className="text-[10px] text-[#8E8E93]">
            {guardConfig.lectureMode ? '网课模式已开 · 听课免拦截' : '标准专注监督中'}
          </div>
        </div>
      </div>

      <span className="kf-tabular shrink-0 text-[20px] font-light tracking-tight text-white">
        {activeFocus || breakCountdownSeconds > 0 ? formatClock(remaining) : '就绪'}
      </span>

      <div className="no-drag flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            const next = !guardConfig.lectureMode;
            updateGuardConfig({ lectureMode: next });
            showToast(next ? '网课模式已开' : '网课模式已关');
          }}
          title="切换网课友好模式"
          className="flex h-7 items-center gap-1 rounded-full px-2 text-[11px]"
          style={
            guardConfig.lectureMode
              ? { background: 'rgba(10, 132, 255, 0.24)', color: '#64B5FF' }
              : { background: 'rgba(255, 255, 255, 0.1)', color: '#AEAEB2' }
          }
        >
          <ShieldCheck className="h-3 w-3" />
          <span>网课</span>
        </button>

        {activeFocus && (
          <>
            <button
              type="button"
              onClick={togglePauseFocus}
              title={activeFocus.paused ? '继续' : '暂停'}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22"
            >
              {activeFocus.paused ? (
                <Play className="h-3 w-3 fill-current" />
              ) : (
                <Pause className="h-3 w-3 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => finishFocus(false)}
              title="完成本轮专注"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0A84FF]/28 text-[#64B5FF] hover:bg-[#0A84FF]/40"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onExitMiniMode}
          title="还原完整主窗口 (Alt+M)"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#D1D1D6] hover:bg-white/20 hover:text-white"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
