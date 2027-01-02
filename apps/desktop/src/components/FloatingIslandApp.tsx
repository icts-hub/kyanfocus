import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Check,
  Plus,
  Brain,
  Sparkles,
  X,
  ArrowUpRight,
  BookMarked,
  ShieldCheck,
  Eye
} from 'lucide-react';
import {
  emitIslandActionNative,
  listenClipboardImageEvent,
  listenIslandOpenThoughtEvent,
  listenIslandStateEvent,
  setIslandLayoutNative,
  showMainWindowNative,
  type ClipboardImagePayload,
  type IslandSyncPayload
} from '../lib/tauriBridge';

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

const DEFAULT_STATE: IslandSyncPayload = {
  activeFocus: null,
  breakCountdownSeconds: 0,
  nextTask: null,
  dueMistakeCount: 0,
  lectureMode: true,
  guardWarning: { active: false, remaining: 0, offender: '' },
  aiRelay: null,
  activeDrill: null
};

/**
 * Independent Always-On-Top Windows 11 Floating Dynamic Island Window (`label: "island"`).
 * Stays pinned at top-center above full-screen lectures / PDFs / notes without stealing focus:
 * - Compact timer & quick launch pill (380x48)
 * - Auto-pops on Win+Shift+S / Snipaste clipboard screenshots -> 1-click AI / Mistake capture (468x126)
 * - Active recall flashcard drop-down -> flip & grade right over your study material (452x204)
 * - Inline quick thought dump (`Alt+T`) (420x52)
 * - 15s lecture-friendly amber warning & 2-step AI clipboard relay
 */
export function FloatingIslandApp() {
  const [state, setState] = useState<IslandSyncPayload>(DEFAULT_STATE);
  const [clipboardImg, setClipboardImg] = useState<ClipboardImagePayload | null>(null);
  const [thoughtOpen, setThoughtOpen] = useState(false);
  const [thoughtText, setThoughtText] = useState('');
  const [drillRevealed, setDrillRevealed] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
    const unlisteners: Array<() => void> = [];

    void Promise.all([
      listenIslandStateEvent((payload) => {
        setState(payload);
      }),
      listenClipboardImageEvent((img) => {
        setClipboardImg(img);
        setThoughtOpen(false);
      }),
      listenIslandOpenThoughtEvent(() => {
        setClipboardImg(null);
        setThoughtOpen(true);
        setTimeout(() => inputRef.current?.focus(), 60);
      })
    ]).then((fns) => {
      unlisteners.push(...fns);
      void emitIslandActionNative({ type: 'request_sync' });
    });

    return () => {
      for (const fn of unlisteners) fn();
    };
  }, []);

  // Reset flashcard flip state whenever a new drill card arrives
  useEffect(() => {
    setDrillRevealed(false);
  }, [state.activeDrill?.id]);

  // Auto-dismiss clipboard capture after 25s of inactivity
  useEffect(() => {
    if (!clipboardImg) return;
    const t = window.setTimeout(() => setClipboardImg(null), 25_000);
    return () => window.clearTimeout(t);
  }, [clipboardImg]);

  // Compute exact native window geometry for current Island mode
  const mode: 'warning' | 'clipboard' | 'drill' | 'thought' | 'relay' | 'compact' =
    state.guardWarning.active
      ? 'warning'
      : clipboardImg
      ? 'clipboard'
      : state.activeDrill
      ? 'drill'
      : thoughtOpen
      ? 'thought'
      : state.aiRelay
      ? 'relay'
      : 'compact';

  useEffect(() => {
    if (mode === 'warning') {
      void setIslandLayoutNative(436, 52, true, false);
    } else if (mode === 'clipboard') {
      void setIslandLayoutNative(468, 128, true, false);
    } else if (mode === 'drill') {
      void setIslandLayoutNative(452, drillRevealed ? 220 : 148, true, false);
    } else if (mode === 'thought') {
      void setIslandLayoutNative(424, 52, true, true);
    } else if (mode === 'relay') {
      void setIslandLayoutNative(456, 52, true, false);
    } else {
      void setIslandLayoutNative(388, 48, true, false);
    }
  }, [mode, drillRevealed]);

  const submitThought = () => {
    const clean = thoughtText.trim();
    if (clean) {
      void emitIslandActionNative({ type: 'add_thought', content: clean });
    }
    setThoughtText('');
    setThoughtOpen(false);
  };

  // 1. 15s Lecture-Friendly Amber Warning
  if (mode === 'warning') {
    return (
      <div
        data-tauri-drag-region
        className="flex h-full w-full items-center justify-between gap-2.5 px-3.5 text-white"
        style={{ background: '#111114', border: '1px solid rgba(255, 159, 10, 0.72)' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF9F0A]" />
          <span className="kf-tabular shrink-0 text-[13px] font-semibold text-[#FF9F0A]">
            {state.guardWarning.remaining}s
          </span>
          <span className="truncate text-[12px] text-[#F5F5F7]">
            {state.guardWarning.offender || '非学习窗口'}
          </span>
        </div>
        <div className="no-drag flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void emitIslandActionNative({ type: 'allow_offender' })}
            className="rounded-full bg-[#0A84FF]/30 px-2.5 py-1 text-[11px] font-medium text-[#7CC0FF] hover:bg-[#0A84FF]/45"
          >
            网课放行
          </button>
          <button
            type="button"
            onClick={() => void emitIslandActionNative({ type: 'dismiss_warning' })}
            className="rounded-full bg-white/12 px-2 py-1 text-[11px] text-white hover:bg-white/20"
          >
            已切回
          </button>
        </div>
      </div>
    );
  }

  // 2. Win+Shift+S / Snipaste Clipboard Screenshot Auto-Pop
  if (mode === 'clipboard' && clipboardImg) {
    return (
      <div
        data-tauri-drag-region
        className="flex h-full w-full flex-col justify-between gap-2 px-3.5 py-2.5 text-white"
        style={{ background: '#0E0E12', border: '1px solid rgba(10, 132, 255, 0.45)' }}
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={clipboardImg.dataUrl}
              alt="剪贴板截图"
              className="h-12 w-20 shrink-0 rounded-[8px] border border-white/15 object-cover"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[12px] font-medium text-white">
                <Sparkles className="h-3.5 w-3.5 text-[#64B5FF]" />
                <span>检测到截图</span>
              </div>
              <div className="kf-tabular text-[10px] text-[#8E8E93]">
                {clipboardImg.width} × {clipboardImg.height}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setClipboardImg(null)}
            className="no-drag flex h-6 w-6 items-center justify-center rounded-full bg-white/8 text-[#AEAEB2] hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

        <div className="no-drag flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const url = clipboardImg.dataUrl;
              setClipboardImg(null);
              void emitIslandActionNative({
                type: 'clipboard_to_ai',
                dataUrl: url,
                scenarioId: 'math1_socratic'
              });
            }}
            className="flex-1 rounded-full bg-[#0A84FF] py-1.5 text-[11px] font-medium text-white hover:bg-[#1E8FFF]"
          >
            数一 AI
          </button>
          <button
            type="button"
            onClick={() => {
              const url = clipboardImg.dataUrl;
              setClipboardImg(null);
              void emitIslandActionNative({
                type: 'clipboard_to_ai',
                dataUrl: url,
                scenarioId: 'mech841_stepwise'
              });
            }}
            className="flex-1 rounded-full bg-[#0A84FF]/24 py-1.5 text-[11px] font-medium text-[#7CC0FF] hover:bg-[#0A84FF]/36"
          >
            841 拆解
          </button>
          <button
            type="button"
            onClick={() => {
              const url = clipboardImg.dataUrl;
              setClipboardImg(null);
              void emitIslandActionNative({
                type: 'clipboard_to_ai',
                dataUrl: url,
                scenarioId: 'english1_sentence'
              });
            }}
            className="flex-1 rounded-full bg-white/10 py-1.5 text-[11px] text-[#E5E5EA] hover:bg-white/18"
          >
            英语精析
          </button>
          <button
            type="button"
            onClick={() => {
              const url = clipboardImg.dataUrl;
              setClipboardImg(null);
              void emitIslandActionNative({ type: 'clipboard_to_mistake', dataUrl: url });
            }}
            className="flex items-center gap-1 rounded-full bg-white/14 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/22"
          >
            <BookMarked className="h-3 w-3" />
            <span>收错题</span>
          </button>
        </div>
      </div>
    );
  }

  // 3. Active Recall Flashcard Pop-Up Drill
  if (mode === 'drill' && state.activeDrill) {
    const card = state.activeDrill;
    return (
      <div
        data-tauri-drag-region
        className="flex h-full w-full flex-col justify-between gap-2 px-4 py-3 text-white"
        style={{ background: '#0E0E12', border: '1px solid rgba(10, 132, 255, 0.42)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="rounded-full bg-[#0A84FF]/22 px-2 py-0.5 text-[10px] font-medium text-[#7CC0FF]">
              {card.kind === 'mistake' ? '错题抽背' : '公式抽背'} · {card.subjectLabel}
            </span>
            <span className="truncate text-[12px] font-medium text-[#F5F5F7]">{card.title}</span>
          </div>
          <button
            type="button"
            onClick={() => void emitIslandActionNative({ type: 'dismiss_drill' })}
            className="no-drag flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/8 text-[#AEAEB2] hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

        <div className="text-[12px] leading-snug text-[#D1D1D6] line-clamp-2">{card.prompt}</div>

        {drillRevealed ? (
          <>
            <div className="rounded-[10px] bg-white/[0.07] px-3 py-2 text-[12px] leading-snug text-white">
              <div className="font-medium text-[#7CC0FF]">{card.answer}</div>
              {card.note && (
                <div className="mt-1 text-[11px] text-[#AEAEB2] line-clamp-2">{card.note}</div>
              )}
            </div>
            <div className="no-drag grid grid-cols-3 gap-2">
              {(
                [
                  ['forgot', '忘记 · 1天', 'bg-[#FF453A]/20 text-[#FF6961]'],
                  ['fuzzy', '模糊 · 3天', 'bg-white/10 text-[#E5E5EA]'],
                  ['mastered', '掌握 · 7天+', 'bg-[#0A84FF] text-white font-medium']
                ] as const
              ).map(([m, label, cls]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    void emitIslandActionNative({
                      type: 'grade_drill',
                      cardId: card.id,
                      kind: card.kind,
                      mastery: m
                    })
                  }
                  className={`rounded-full py-1.5 text-[11px] ${cls}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="no-drag flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrillRevealed(true)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0A84FF] py-1.5 text-[12px] font-medium text-white hover:bg-[#1E8FFF]"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>核对答案</span>
            </button>
            <button
              type="button"
              onClick={() => void emitIslandActionNative({ type: 'trigger_drill' })}
              className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-[#D1D1D6] hover:bg-white/18"
            >
              换一题
            </button>
          </div>
        )}
      </div>
    );
  }

  // 4. Inline Quick Thought Capture (Alt+T)
  if (mode === 'thought') {
    return (
      <div
        className="flex h-full w-full items-center gap-2 px-3 text-white"
        style={{ background: '#0E0E12', border: '1px solid rgba(255, 255, 255, 0.18)' }}
      >
        <input
          ref={inputRef}
          value={thoughtText}
          onChange={(e) => setThoughtText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submitThought();
            else if (e.key === 'Escape') {
              setThoughtText('');
              setThoughtOpen(false);
            }
          }}
          placeholder="速记杂念，Enter 暂存…"
          className="no-drag min-w-0 flex-1 bg-transparent text-[13px] text-white placeholder-[#8E8E93] outline-none"
        />
        <button
          type="button"
          onClick={submitThought}
          className="no-drag rounded-full bg-[#0A84FF] px-3 py-1 text-[11px] font-medium text-white"
        >
          暂存
        </button>
        <button
          type="button"
          onClick={() => {
            setThoughtText('');
            setThoughtOpen(false);
          }}
          className="no-drag flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-[#AEAEB2]"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  // 5. 2-Step AI Clipboard Relay Bar
  if (mode === 'relay' && state.aiRelay) {
    return (
      <div
        data-tauri-drag-region
        className="flex h-full w-full items-center justify-between gap-2 px-3.5 text-white"
        style={{ background: '#0E0E12', border: '1px solid rgba(10, 132, 255, 0.45)' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#64B5FF]" />
          <span className="truncate text-[12px] text-[#F5F5F7]">
            {state.aiRelay.step === 'image_copied'
              ? `已复制图 · ${state.aiRelay.scenarioLabel}`
              : `已复制词 · ${state.aiRelay.scenarioLabel}`}
          </span>
        </div>
        <div className="no-drag flex shrink-0 items-center gap-1.5">
          {state.aiRelay.step === 'image_copied' ? (
            <button
              type="button"
              onClick={() => void emitIslandActionNative({ type: 'relay_switch_prompt' })}
              className="rounded-full bg-[#0A84FF] px-2.5 py-1 text-[11px] font-medium text-white"
            >
              切提示词 (Alt+V)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void emitIslandActionNative({ type: 'relay_flowback_mistake' })}
              className="rounded-full bg-[#0A84FF] px-2.5 py-1 text-[11px] font-medium text-white"
            >
              收为错题
            </button>
          )}
          <button
            type="button"
            onClick={() => void emitIslandActionNative({ type: 'relay_dismiss' })}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-[#AEAEB2] hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>
    );
  }

  // 6. Default Sleek Compact Floating Pill (388x48)
  const af = state.activeFocus;
  const nt = state.nextTask;
  const remaining = af ? af.remainingSeconds : state.breakCountdownSeconds;

  return (
    <div
      data-tauri-drag-region
      className="flex h-full w-full items-center justify-between gap-2 px-3 text-white"
      style={{ background: '#0D0D10', border: '1px solid rgba(255, 255, 255, 0.12)' }}
    >
      <div data-tauri-drag-region className="flex min-w-0 flex-1 items-center gap-2">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{
            background: af ? (af.paused ? '#FF9F0A' : '#0A84FF') : '#6E6E73'
          }}
        />
        <span className="truncate text-[12px] font-medium text-[#F5F5F7]">
          {af
            ? af.subjectLabel
            : state.breakCountdownSeconds > 0
            ? '休息'
            : nt
            ? nt.title
            : 'KyanFocus'}
        </span>
        {(af || state.breakCountdownSeconds > 0) && (
          <span className="kf-tabular shrink-0 text-[13px] font-semibold text-white">
            {formatClock(remaining)}
          </span>
        )}
      </div>

      <div className="no-drag flex shrink-0 items-center gap-1">
        {af ? (
          <>
            <button
              type="button"
              onClick={() => void emitIslandActionNative({ type: 'toggle_focus' })}
              title={af.paused ? '继续' : '暂停'}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22"
            >
              {af.paused ? <Play className="h-3 w-3 fill-current" /> : <Pause className="h-3 w-3 fill-current" />}
            </button>
            <button
              type="button"
              onClick={() => void emitIslandActionNative({ type: 'finish_focus' })}
              title="完成专注"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0A84FF]/28 text-[#64B5FF] hover:bg-[#0A84FF]/42"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void emitIslandActionNative({ type: 'toggle_lecture_mode' })}
              title="网课模式"
              className="flex h-7 w-7 items-center justify-center rounded-full"
              style={
                state.lectureMode
                  ? { background: 'rgba(10, 132, 255, 0.22)', color: '#64B5FF' }
                  : { background: 'rgba(255, 255, 255, 0.08)', color: '#8E8E93' }
              }
            >
              <ShieldCheck className="h-3.5 w-3.5" />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => void emitIslandActionNative({ type: 'start_next_task' })}
            title="一键开始今日下一任务"
            className="flex h-7 items-center gap-1 rounded-full bg-[#0A84FF] px-2.5 text-[11px] font-medium text-white hover:bg-[#1E8FFF]"
          >
            <Play className="h-2.5 w-2.5 fill-current" />
            <span>开始</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void emitIslandActionNative({ type: 'trigger_drill' })}
          title="抽背一题 (Alt+R)"
          className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#D1D1D6] hover:bg-white/20 hover:text-white"
        >
          <Brain className="h-3.5 w-3.5" />
          {state.dueMistakeCount > 0 && (
            <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#0A84FF]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setThoughtOpen(true);
            setTimeout(() => inputRef.current?.focus(), 60);
          }}
          title="速记杂念 (Alt+T)"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#D1D1D6] hover:bg-white/20 hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => void showMainWindowNative()}
          title="打开主窗口"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#D1D1D6] hover:bg-white/20 hover:text-white"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
