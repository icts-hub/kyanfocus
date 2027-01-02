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
  Eye
} from 'lucide-react';
import {
  emitIslandActionNative,
  listenClipboardImageEvent,
  listenIslandOpenThoughtEvent,
  listenIslandPinnedEvent,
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
  mainFocused: true,
  activeFocus: null,
  breakCountdownSeconds: 0,
  nextTask: null,
  dueMistakeCount: 0,
  lectureMode: true,
  guardWarning: { active: false, remaining: 0, offender: '' },
  aiRelay: null,
  activeDrill: null
};

const PILL_SURFACE = {
  background: 'rgba(11, 11, 14, 0.94)',
  boxShadow:
    '0 12px 30px -4px rgba(0, 0, 0, 0.44), 0 0 0 0.5px rgba(255, 255, 255, 0.14), inset 0 0.5px 0 rgba(255, 255, 255, 0.16)'
} as const;

/**
 * Pure Alpha-Transparent Apple Dynamic Island Capsule (`label: "island"`):
 * - Hidden (`visible: false`) by default and whenever idle or viewing the main window.
 * - Glides into view ONLY when: focusing in background, Win+Shift+S screenshot captured,
 *   active-recall flashcard triggered (`Alt+R`), inline thought (`Alt+T`), 15s warning,
 *   or manually toggled (`Alt+M`).
 * - Ultra-clean resting capsule (dot + subject + timer + progress ring); hover expands controls.
 */
export function FloatingIslandApp() {
  const [state, setState] = useState<IslandSyncPayload>(DEFAULT_STATE);
  const [clipboardImg, setClipboardImg] = useState<ClipboardImagePayload | null>(null);
  const [thoughtOpen, setThoughtOpen] = useState(false);
  const [thoughtText, setThoughtText] = useState('');
  const [drillRevealed, setDrillRevealed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [manuallyPinned, setManuallyPinned] = useState(false);
  const [hiddenByUser, setHiddenByUser] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastLayoutKeyRef = useRef<string>('hidden');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.setAttribute('data-window', 'island');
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
      }),
      listenIslandPinnedEvent((pinned) => {
        setManuallyPinned(pinned);
        setHiddenByUser(!pinned);
        if (!pinned) {
          setHovered(false);
          setThoughtOpen(false);
          setClipboardImg(null);
        }
      })
    ]).then((fns) => {
      unlisteners.push(...fns);
      void emitIslandActionNative({ type: 'request_sync' });
    });

    return () => {
      for (const fn of unlisteners) fn();
    };
  }, []);

  useEffect(() => {
    setDrillRevealed(false);
  }, [state.activeDrill?.id]);

  useEffect(() => {
    if (state.activeFocus) {
      setHiddenByUser(false);
    }
  }, [state.activeFocus?.taskTitle]);

  // Auto-dismiss clipboard screenshot pop-up after 12s
  useEffect(() => {
    if (!clipboardImg) return;
    const t = window.setTimeout(() => setClipboardImg(null), 12_000);
    return () => window.clearTimeout(t);
  }, [clipboardImg]);

  const hasTransient = Boolean(
    state.guardWarning.active ||
      clipboardImg ||
      state.activeDrill ||
      thoughtOpen ||
      state.aiRelay
  );
  const hasBackgroundFocus = Boolean(
    !hiddenByUser &&
      (state.activeFocus || state.breakCountdownSeconds > 0) &&
      !state.mainFocused
  );
  const shouldShow = hasTransient || hasBackgroundFocus || manuallyPinned;

  const mode: 'hidden' | 'warning' | 'clipboard' | 'drill' | 'thought' | 'relay' | 'expanded' | 'compact' =
    !shouldShow
      ? 'hidden'
      : state.guardWarning.active
      ? 'warning'
      : clipboardImg
      ? 'clipboard'
      : state.activeDrill
      ? 'drill'
      : thoughtOpen
      ? 'thought'
      : state.aiRelay
      ? 'relay'
      : hovered
      ? 'expanded'
      : 'compact';

  // Resize transparent native frame with comfortable shadow padding so corners never clip
  useEffect(() => {
    const layoutKey = `${mode}:${drillRevealed ? 1 : 0}`;
    if (lastLayoutKeyRef.current === layoutKey) return;
    lastLayoutKeyRef.current = layoutKey;

    if (mode === 'hidden') {
      void setIslandLayoutNative(256, 62, false, false);
    } else if (mode === 'warning') {
      void setIslandLayoutNative(416, 68, true, false);
    } else if (mode === 'clipboard') {
      void setIslandLayoutNative(436, 138, true, false);
    } else if (mode === 'drill') {
      void setIslandLayoutNative(442, drillRevealed ? 240 : 162, true, false);
    } else if (mode === 'thought') {
      void setIslandLayoutNative(396, 68, true, true);
    } else if (mode === 'relay') {
      void setIslandLayoutNative(436, 68, true, false);
    } else if (mode === 'expanded') {
      void setIslandLayoutNative(376, 70, true, false);
    } else {
      void setIslandLayoutNative(248, 62, true, false);
    }
  }, [mode, drillRevealed]);

  const hideNow = () => {
    setManuallyPinned(false);
    setHiddenByUser(true);
    setHovered(false);
    setThoughtOpen(false);
    setClipboardImg(null);
    void setIslandLayoutNative(248, 62, false, false);
  };

  const submitThought = () => {
    const clean = thoughtText.trim();
    if (clean) {
      void emitIslandActionNative({ type: 'add_thought', content: clean });
    }
    setThoughtText('');
    setThoughtOpen(false);
  };

  if (mode === 'hidden') {
    return null;
  }

  return (
    <div
      className="flex h-full w-full items-start justify-center bg-transparent px-3 pb-4 pt-1.5"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* 1. 15s Lecture-Friendly Amber Warning Capsule */}
      {mode === 'warning' && (
        <div
          data-tauri-drag-region
          className="flex h-[40px] w-full items-center justify-between gap-2.5 rounded-full px-3.5 text-white"
          style={{
            ...PILL_SURFACE,
            boxShadow:
              '0 12px 30px -4px rgba(0, 0, 0, 0.48), 0 0 0 1px rgba(255, 159, 10, 0.62)'
          }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF9F0A]" />
            <span className="kf-tabular shrink-0 text-[12px] font-semibold text-[#FF9F0A]">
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
              className="rounded-full bg-[#0A84FF]/28 px-2.5 py-0.5 text-[11px] font-medium text-[#7CC0FF] hover:bg-[#0A84FF]/42"
            >
              网课放行
            </button>
            <button
              type="button"
              onClick={() => void emitIslandActionNative({ type: 'dismiss_warning' })}
              className="rounded-full bg-white/12 px-2 py-0.5 text-[11px] text-white hover:bg-white/20"
            >
              已切回
            </button>
          </div>
        </div>
      )}

      {/* 2. Clipboard Screenshot Auto-Pop Capsule */}
      {mode === 'clipboard' && clipboardImg && (
        <div
          data-tauri-drag-region
          className="flex w-full flex-col gap-2.5 rounded-[22px] px-3.5 py-3 text-white"
          style={PILL_SURFACE}
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src={clipboardImg.dataUrl}
                alt="截图"
                className="h-11 w-[72px] shrink-0 rounded-[10px] border border-white/12 object-cover"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[12px] font-medium text-white">
                  <Sparkles className="h-3.5 w-3.5 text-[#64B5FF]" />
                  <span>截图已就绪</span>
                </div>
                <div className="kf-tabular text-[10px] text-[#8E8E93]">
                  {clipboardImg.width} × {clipboardImg.height}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setClipboardImg(null)}
              className="no-drag flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-[#AEAEB2] hover:text-white"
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
              className="flex-1 rounded-full bg-white/12 py-1.5 text-[11px] font-medium text-[#E5E5EA] hover:bg-white/20"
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
                  scenarioId: 'handwriting_audit'
                });
              }}
              className="flex-1 rounded-full bg-white/10 py-1.5 text-[11px] text-[#D1D1D6] hover:bg-white/18"
            >
              草稿纠错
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
              <span>错题</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Active Recall Flashcard Drop-Down Capsule */}
      {mode === 'drill' && state.activeDrill && (
        <div
          data-tauri-drag-region
          className="flex w-full flex-col gap-2.5 rounded-[24px] px-4 py-3.5 text-white"
          style={PILL_SURFACE}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A84FF]" />
              <span className="truncate text-[12px] font-medium text-[#F5F5F7]">
                {state.activeDrill.subjectLabel} · {state.activeDrill.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void emitIslandActionNative({ type: 'dismiss_drill' })}
              className="no-drag flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#AEAEB2] hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </div>

          <div className="line-clamp-2 text-[12px] leading-relaxed text-[#C7C7CC]">
            {state.activeDrill.prompt}
          </div>

          {drillRevealed ? (
            <>
              <div className="rounded-[14px] bg-white/[0.07] px-3 py-2 text-[12px] leading-snug">
                <div className="font-medium text-[#7CC0FF]">{state.activeDrill.answer}</div>
                {state.activeDrill.note && (
                  <div className="mt-1 line-clamp-2 text-[11px] text-[#AEAEB2]">
                    {state.activeDrill.note}
                  </div>
                )}
              </div>
              <div className="no-drag grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['forgot', '忘记', 'bg-white/10 text-[#FF6961] hover:bg-white/16'],
                    ['fuzzy', '模糊', 'bg-white/10 text-[#E5E5EA] hover:bg-white/16'],
                    ['mastered', '掌握', 'bg-[#0A84FF] text-white font-medium hover:bg-[#1E8FFF]']
                  ] as const
                ).map(([m, label, cls]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      void emitIslandActionNative({
                        type: 'grade_drill',
                        cardId: state.activeDrill!.id,
                        kind: state.activeDrill!.kind,
                        mastery: m
                      })
                    }
                    className={`rounded-full py-1.5 text-[11px] transition-colors ${cls}`}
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
      )}

      {/* 4. Inline Quick Thought Capture Capsule (Alt+T) */}
      {mode === 'thought' && (
        <div
          className="flex h-[40px] w-full items-center gap-2 rounded-full px-3.5 text-white"
          style={PILL_SURFACE}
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
            className="no-drag min-w-0 flex-1 bg-transparent text-[12px] text-white placeholder-[#8E8E93] outline-none"
          />
          <button
            type="button"
            onClick={submitThought}
            className="no-drag rounded-full bg-[#0A84FF] px-3 py-1 text-[11px] font-medium text-white"
          >
            存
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
      )}

      {/* 5. 2-Step AI Clipboard Relay Capsule */}
      {mode === 'relay' && state.aiRelay && (
        <div
          data-tauri-drag-region
          className="flex h-[40px] w-full items-center justify-between gap-2 rounded-full px-3.5 text-white"
          style={PILL_SURFACE}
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
                className="rounded-full bg-[#0A84FF] px-2.5 py-0.5 text-[11px] font-medium text-white"
              >
                切提示词 (Alt+V)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void emitIslandActionNative({ type: 'relay_flowback_mistake' })}
                className="rounded-full bg-[#0A84FF] px-2.5 py-0.5 text-[11px] font-medium text-white"
              >
                收错题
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
      )}

      {/* 6. Hover-Expanded Sleek Capsule (348x42) */}
      {mode === 'expanded' && (
        <div
          data-tauri-drag-region
          className="flex h-[42px] w-full items-center justify-between gap-2 rounded-full px-3.5 text-white"
          style={PILL_SURFACE}
        >
          <div data-tauri-drag-region className="flex min-w-0 flex-1 items-center gap-2">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{
                background: state.activeFocus
                  ? state.activeFocus.paused
                    ? '#FF9F0A'
                    : '#0A84FF'
                  : '#8E8E93'
              }}
            />
            <span className="truncate text-[12px] font-medium text-[#F5F5F7]">
              {state.activeFocus
                ? state.activeFocus.subjectLabel
                : state.breakCountdownSeconds > 0
                ? '休息'
                : 'KyanFocus'}
            </span>
            {(state.activeFocus || state.breakCountdownSeconds > 0) && (
              <span className="kf-tabular shrink-0 text-[13px] font-semibold text-white">
                {formatClock(
                  state.activeFocus
                    ? state.activeFocus.remainingSeconds
                    : state.breakCountdownSeconds
                )}
              </span>
            )}
          </div>

          <div className="no-drag flex shrink-0 items-center gap-1">
            {state.activeFocus ? (
              <>
                <button
                  type="button"
                  onClick={() => void emitIslandActionNative({ type: 'toggle_focus' })}
                  title={state.activeFocus.paused ? '继续' : '暂停'}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22"
                >
                  {state.activeFocus.paused ? (
                    <Play className="h-3 w-3 fill-current" />
                  ) : (
                    <Pause className="h-3 w-3 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void emitIslandActionNative({ type: 'finish_focus' })}
                  title="完成"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0A84FF]/28 text-[#64B5FF] hover:bg-[#0A84FF]/42"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void emitIslandActionNative({ type: 'start_next_task' })}
                title="开始"
                className="flex h-7 items-center gap-1 rounded-full bg-[#0A84FF] px-2.5 text-[11px] font-medium text-white hover:bg-[#1E8FFF]"
              >
                <Play className="h-2.5 w-2.5 fill-current" />
                <span>开始</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void emitIslandActionNative({ type: 'trigger_drill' })}
              title="抽背 (Alt+R)"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#D1D1D6] hover:bg-white/20 hover:text-white"
            >
              <Brain className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setThoughtOpen(true);
                setTimeout(() => inputRef.current?.focus(), 60);
              }}
              title="杂念 (Alt+T)"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#D1D1D6] hover:bg-white/20 hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => void showMainWindowNative()}
              title="主窗口"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#D1D1D6] hover:bg-white/20 hover:text-white"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={hideNow}
              title="隐藏灵动岛 (Alt+M)"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/8 text-[#8E8E93] hover:bg-white/18 hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* 7. Ultra-Clean Resting Apple Dynamic Island Capsule (216x34) */}
      {mode === 'compact' && (
        <div
          data-tauri-drag-region
          className="flex h-[34px] min-w-[186px] items-center justify-between gap-3 rounded-full px-3.5 text-white"
          style={PILL_SURFACE}
        >
          <div data-tauri-drag-region className="flex min-w-0 items-center gap-2">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{
                background: state.activeFocus
                  ? state.activeFocus.paused
                    ? '#FF9F0A'
                    : '#0A84FF'
                  : '#8E8E93'
              }}
            />
            <span className="max-w-[92px] truncate text-[12px] font-medium text-[#F5F5F7]">
              {state.activeFocus
                ? state.activeFocus.subjectLabel
                : state.breakCountdownSeconds > 0
                ? '休息中'
                : 'KyanFocus'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="kf-tabular text-[13px] font-semibold tracking-tight text-white">
              {state.activeFocus
                ? formatClock(state.activeFocus.remainingSeconds)
                : state.breakCountdownSeconds > 0
                ? formatClock(state.breakCountdownSeconds)
                : '待命'}
            </span>
            <svg width="15" height="15" viewBox="0 0 16 16" className="-rotate-90">
              <circle
                cx="8"
                cy="8"
                r="6"
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="1.8"
              />
              <circle
                cx="8"
                cy="8"
                r="6"
                fill="none"
                stroke="#0A84FF"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 6}
                strokeDashoffset={
                  2 *
                  Math.PI *
                  6 *
                  (1 -
                    (state.activeFocus
                      ? state.activeFocus.progress
                      : state.breakCountdownSeconds > 0
                      ? 1 - state.breakCountdownSeconds / 300
                      : 0))
                }
              />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}
