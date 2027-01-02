import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Check,
  X,
  Volume2,
  CloudRain,
  BookOpen,
  Upload,
  Scissors,
  Sparkles,
  ShieldAlert,
  ChevronUp
} from 'lucide-react';
import { useKyanStore } from '../store/useKyanStore';
import { getSmtcStatus, sendSmtcAction, type SmtcStatus } from '../lib/tauriBridge';
import { whiteNoiseEngine, type NoisePreset } from '../lib/whiteNoise';
import { ISLAND_SPRING, TAP_FEEDBACK } from '../lib/motion';

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

const HOVER_OPEN_DELAY_MS = 110;
const HOVER_CLOSE_GRACE_MS = 520;

export function DynamicIsland() {
  const {
    activeFocus,
    breakCountdownSeconds,
    noisePreset,
    noiseVolume,
    setNoisePreset,
    togglePauseFocus,
    finishFocus,
    toggleIslandWarningPreview,
    guardConfig,
    updateGuardConfig,
    allowCurrentOffenderAsStudy,
    guardSnapshot,
    simulateGuardEscalation,
    aiRelay,
    openSnipCapture,
    switchAiRelayToPrompt,
    flowbackAiRelayToMistake,
    dismissAiRelay,
    getSubjectNames,
    openSheet,
    showToast
  } = useKyanStore();

  const subjectNames = getSubjectNames();

  const [hoverOpen, setHoverOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [smtc, setSmtc] = useState<SmtcStatus>({
    available: false,
    isPlaying: false,
    title: '',
    artist: '',
    sourceApp: ''
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const pointerDownInsideRef = useRef(false);

  const clearOpenTimer = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const collapseNow = useCallback(() => {
    clearOpenTimer();
    clearCloseTimer();
    setPinned(false);
    setHoverOpen(false);
  }, [clearCloseTimer, clearOpenTimer]);

  const pinOpen = useCallback(() => {
    clearOpenTimer();
    clearCloseTimer();
    setPinned(true);
    setHoverOpen(true);
  }, [clearCloseTimer, clearOpenTimer]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      clearOpenTimer();
      clearCloseTimer();
    };
  }, [clearCloseTimer, clearOpenTimer]);

  // Track active pointer presses so island never collapses mid-click
  useEffect(() => {
    const clearDown = () => {
      pointerDownInsideRef.current = false;
    };
    window.addEventListener('pointerup', clearDown);
    window.addEventListener('pointercancel', clearDown);
    return () => {
      window.removeEventListener('pointerup', clearDown);
      window.removeEventListener('pointercancel', clearDown);
    };
  }, []);

  // Sync procedural offline WebAudio white noise
  useEffect(() => {
    if (noisePreset === 'off') {
      whiteNoiseEngine.stop();
    } else {
      whiteNoiseEngine.start(noisePreset, noiseVolume);
    }
    return () => {
      whiteNoiseEngine.stop();
    };
  }, [noisePreset, noiseVolume]);

  // Poll Windows 11 SMTC media status every 3s
  useEffect(() => {
    let active = true;
    const poll = async () => {
      const status = await getSmtcStatus();
      if (active) setSmtc(status);
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  // Global Drag-and-Drop image capture into Dynamic Island -> MistakeCard
  useEffect(() => {
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        dragCounter += 1;
        setDragActive(true);
      }
    };
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
      }
    };
    const onDragLeave = () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) setDragActive(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setDragActive(false);
      const file = Array.from(e.dataTransfer?.files ?? []).find((f) =>
        f.type.startsWith('image/')
      );
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : null;
        openSheet('mistake', {
          image: dataUrl,
          prefill: {
            subject: activeFocus?.subject ?? 'math1',
            bookRef: file.name.replace(/\.[^.]+$/, '')
          }
        });
        showToast(`灵动岛已收容题目图片「${file.name}」，请补充核心思路入库`);
      };
      reader.readAsDataURL(file);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [activeFocus?.subject, openSheet, showToast]);

  const cycleNoise = () => {
    const order: NoisePreset[] = ['off', 'rain', 'library'];
    const next = order[(order.indexOf(noisePreset) + 1) % order.length];
    setNoisePreset(next);
  };

  const isGuardWarning = guardSnapshot.stage === 'warning_15s';
  const isWarning = Boolean((isGuardWarning || activeFocus?.warningPreview15s) && !dragActive);
  const isAiRelayActive = Boolean(aiRelay && !dragActive && !isWarning);

  // Visibility: show whenever focusing, resting, dragging an image, AI relay active, or guard warning
  const isVisible = Boolean(
    activeFocus || breakCountdownSeconds > 0 || dragActive || isAiRelayActive || isGuardWarning
  );

  const isExpanded = Boolean((hoverOpen || pinned || dragActive) && !isWarning && !isAiRelayActive);

  // Reset expand/pin state whenever the island hides
  useEffect(() => {
    if (!isVisible) {
      collapseNow();
    }
  }, [isVisible, collapseNow]);

  // Outside click & Escape cleanly collapse an expanded/pinned island
  useEffect(() => {
    if (!isExpanded || dragActive) return;
    const onOutsidePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        collapseNow();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        collapseNow();
      }
    };
    document.addEventListener('pointerdown', onOutsidePointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onOutsidePointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isExpanded, dragActive, collapseNow]);

  if (!isVisible) return null;

  const remaining = activeFocus
    ? Math.max(0, activeFocus.plannedSeconds - activeFocus.elapsedSeconds)
    : breakCountdownSeconds;
  const pct = activeFocus
    ? Math.min(1, activeFocus.elapsedSeconds / Math.max(1, activeFocus.plannedSeconds))
    : 1 - breakCountdownSeconds / 300;
  const mediaPlaying = smtc.isPlaying || noisePreset !== 'off';
  const warningCountdown = isGuardWarning ? guardSnapshot.warningRemaining : 11;

  const mediaLabel =
    smtc.available && smtc.title
      ? `${smtc.title}${smtc.artist ? ` · ${smtc.artist}` : ''}`
      : noisePreset === 'rain'
      ? '雨声'
      : noisePreset === 'library'
      ? '自习室'
      : '白噪音';

  const targetWidth = dragActive
    ? 450
    : isAiRelayActive
    ? 560
    : isWarning
    ? 432
    : isExpanded
    ? 544
    : 232;

  const targetRadius = dragActive ? 26 : isExpanded ? 26 : 9999;

  const handleContainerPointerEnter = () => {
    clearCloseTimer();
    if (isExpanded || isWarning || isAiRelayActive || dragActive) return;
    clearOpenTimer();
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      setHoverOpen(true);
    }, HOVER_OPEN_DELAY_MS);
  };

  const handleContainerPointerMove = () => {
    if (closeTimerRef.current !== null) {
      clearCloseTimer();
    }
  };

  const handleContainerPointerLeave = () => {
    clearOpenTimer();
    if (pinned || pointerDownInsideRef.current || dragActive) return;
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      if (!pointerDownInsideRef.current && !containerRef.current?.matches(':hover')) {
        setHoverOpen(false);
      }
    }, HOVER_CLOSE_GRACE_MS);
  };

  const handleContainerPointerDown = () => {
    pointerDownInsideRef.current = true;
    clearCloseTimer();
  };

  return (
    <div className="no-drag pointer-events-none fixed left-[232px] right-0 top-2.5 z-40 flex justify-center">
      {/* Asymmetric hitbox wrapper: tight when collapsed, generous invisible hover cushion when expanded */}
      <div
        ref={containerRef}
        onPointerEnter={handleContainerPointerEnter}
        onPointerMove={handleContainerPointerMove}
        onPointerLeave={handleContainerPointerLeave}
        onPointerDown={handleContainerPointerDown}
        className={`no-drag pointer-events-auto ${
          isExpanded ? '-mx-4 -mt-1.5 px-4 pb-4 pt-1.5' : ''
        }`}
      >
        <motion.div
          initial={false}
          animate={{
            width: targetWidth,
            borderRadius: targetRadius,
            x: isWarning ? [0, -4, 4, -3, 3, 0] : 0
          }}
          transition={ISLAND_SPRING}
          className={`kf-island no-drag overflow-hidden text-white ${
            isWarning ? 'kf-island-warning' : dragActive ? 'kf-island-drag' : ''
          }`}
          style={{ transformOrigin: 'top center' }}
        >
          {/* State 4: Drag-and-Drop Image Swallow */}
          {dragActive ? (
            <div className="p-4">
              <div
                className="flex flex-col items-center justify-center gap-1.5 rounded-[18px] px-5 py-6 text-center"
                style={{
                  background: 'rgba(10, 132, 255, 0.12)',
                  border: '1px dashed rgba(10, 132, 255, 0.55)'
                }}
              >
                <Upload className="h-5 w-5 text-[#64B5FF]" strokeWidth={1.7} />
                <div className="text-[14px] font-medium text-white">松手收为错题</div>
                <div className="text-[11px] text-[#8E8E93]">
                  {subjectNames[activeFocus?.subject ?? 'math1']}
                </div>
              </div>
            </div>
          ) : isWarning ? (
            /* State 3: 15s Subtle Amber Micro-Shake Warning (Real Guard or Preview) */
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF9F0A]" />
                <span className="truncate text-[13px] text-[#F5F5F7]">
                  {warningCountdown} 秒后锁定
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="kf-tabular text-[13px] font-semibold text-[#FF9F0A]">
                  00:{String(warningCountdown).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => void allowCurrentOffenderAsStudy()}
                  className="cursor-pointer rounded-full bg-[#0A84FF]/28 px-2.5 py-0.5 text-[11px] font-medium text-[#7CC0FF] hover:bg-[#0A84FF]/40"
                >
                  这是网课，放行
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isGuardWarning) void simulateGuardEscalation('monitoring');
                    else toggleIslandWarningPreview();
                  }}
                  className="cursor-pointer rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] text-white hover:bg-white/20"
                >
                  已切回
                </button>
              </div>
            </div>
          ) : isAiRelayActive && aiRelay ? (
            /* State 5: Zero-Cost Web Flagship AI 2-Step Clipboard Relay + 1-Click Mistake Flowback */
            <div className="flex items-center justify-between gap-2.5 px-4 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#64B5FF]" />
                <span className="truncate text-[12px] text-[#F5F5F7]">
                  {aiRelay.step === 'image_copied'
                    ? `已复制图片 · ${aiRelay.scenarioLabel}`
                    : `已复制提示词 · ${aiRelay.scenarioLabel}`}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {aiRelay.step === 'image_copied' ? (
                  <motion.button
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    onClick={() => void switchAiRelayToPrompt()}
                    className="cursor-pointer rounded-full bg-[#0A84FF] px-3 py-1 text-[11px] font-medium text-white"
                  >
                    切提示词 (Alt+V)
                  </motion.button>
                ) : (
                  <motion.button
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    onClick={flowbackAiRelayToMistake}
                    className="cursor-pointer rounded-full bg-[#0A84FF] px-3 py-1 text-[11px] font-medium text-white"
                  >
                    收为错题
                  </motion.button>
                )}

                {aiRelay.step === 'image_copied' && (
                  <motion.button
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    onClick={flowbackAiRelayToMistake}
                    className="cursor-pointer rounded-full bg-white/12 px-2.5 py-1 text-[11px] text-[#E5E5EA] hover:bg-white/20"
                  >
                    收为错题
                  </motion.button>
                )}

                <button
                  type="button"
                  onClick={dismissAiRelay}
                  title="关闭接力提示"
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/8 text-[#AEAEB2] hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          ) : isExpanded ? (
            /* State 2: Expanded Interactive Panel (Click-Pinned or Hover-Grace Locked) */
            <div className="flex flex-col gap-3.5 px-5 py-4" data-island-state="expanded">
              {/* Top Row */}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium text-white">
                    {activeFocus
                      ? `${subjectNames[activeFocus.subject]} · ${activeFocus.taskTitle}`
                      : '专注完成 · 休息倒计时'}
                  </div>
                  <div className="text-[11px] text-[#8E8E93]">
                    {activeFocus
                      ? activeFocus.paused
                        ? '已暂停'
                        : guardConfig.lectureMode
                        ? '网课模式'
                        : '专注中'
                      : '休息中'}
                  </div>
                </div>

                <div className="kf-tabular text-[28px] font-light leading-none tracking-tight text-white">
                  {formatClock(remaining)}
                </div>

                <div className="flex items-center gap-1.5">
                  {activeFocus && (
                    <>
                      <motion.button
                        type="button"
                        whileTap={TAP_FEEDBACK}
                        onClick={(e) => {
                          e.stopPropagation();
                          pinOpen();
                          togglePauseFocus();
                        }}
                        title={activeFocus.paused ? '继续' : '暂停'}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22"
                      >
                        {activeFocus.paused ? (
                          <Play className="h-3.5 w-3.5 fill-current" />
                        ) : (
                          <Pause className="h-3.5 w-3.5 fill-current" />
                        )}
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={TAP_FEEDBACK}
                        onClick={(e) => {
                          e.stopPropagation();
                          collapseNow();
                          finishFocus(false);
                        }}
                        title="完成本轮专注"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#0A84FF]/25 text-[#64B5FF] hover:bg-[#0A84FF]/38"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={TAP_FEEDBACK}
                        onClick={(e) => {
                          e.stopPropagation();
                          collapseNow();
                          finishFocus(true, '主动中断专注');
                        }}
                        title="中断专注"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/8 text-[#8E8E93] hover:bg-white/16 hover:text-[#FF453A]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </motion.button>
                    </>
                  )}
                  <motion.button
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    onClick={(e) => {
                      e.stopPropagation();
                      collapseNow();
                    }}
                    title="收起灵动岛"
                    aria-label="收起灵动岛"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#8E8E93] hover:bg-white/16 hover:text-white"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              </div>

              {/* SMTC Audio Waveform & Offline White Noise Row */}
              <div className="flex items-center gap-3 rounded-[14px] bg-white/[0.06] px-3.5 py-2.5">
                <div className="flex h-4 items-center gap-[2.5px]">
                  {[0.45, 0.9, 0.65, 1.0, 0.5].map((h, i) => (
                    <motion.span
                      key={i}
                      animate={
                        mediaPlaying
                          ? { scaleY: [h * 0.4, h, h * 0.5, h * 0.95] }
                          : { scaleY: 0.25 }
                      }
                      transition={{
                        repeat: Infinity,
                        duration: 1.1 + i * 0.14,
                        repeatType: 'mirror',
                        ease: 'easeInOut'
                      }}
                      className="h-3.5 w-[2px] origin-center rounded-full"
                      style={{ background: i === 2 ? '#0A84FF' : '#D1D1D6' }}
                    />
                  ))}
                </div>

                <span className="min-w-0 flex-1 truncate text-[12px] text-[#D1D1D6]">
                  {mediaLabel}
                </span>

                <div className="flex items-center gap-2 text-[#8E8E93]">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      pinOpen();
                      void sendSmtcAction('prev');
                    }}
                    title="上一首 (SMTC)"
                    className="cursor-pointer p-1 hover:text-white"
                  >
                    <SkipBack className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      pinOpen();
                      if (smtc.available) void sendSmtcAction('toggle');
                      else cycleNoise();
                    }}
                    title="播放 / 暂停"
                    className="cursor-pointer p-1 hover:text-white"
                  >
                    {mediaPlaying ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      pinOpen();
                      void sendSmtcAction('next');
                    }}
                    title="下一首 (SMTC)"
                    className="cursor-pointer p-1 hover:text-white"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </button>
                </div>

                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={(e) => {
                    e.stopPropagation();
                    pinOpen();
                    cycleNoise();
                  }}
                  className="flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px]"
                  style={
                    noisePreset !== 'off'
                      ? { background: 'rgba(10, 132, 255, 0.22)', color: '#64B5FF' }
                      : { background: 'rgba(255, 255, 255, 0.08)', color: '#AEAEB2' }
                  }
                >
                  {noisePreset === 'rain' ? (
                    <CloudRain className="h-3 w-3" />
                  ) : noisePreset === 'library' ? (
                    <BookOpen className="h-3 w-3" />
                  ) : (
                    <Volume2 className="h-3 w-3" />
                  )}
                  <span>
                    {noisePreset === 'rain'
                      ? '雨声'
                      : noisePreset === 'library'
                      ? '自习室'
                      : '白噪音'}
                  </span>
                </motion.button>
              </div>

              {/* Bottom Quick Action Chips */}
              <div className="flex flex-wrap items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={(e) => {
                    e.stopPropagation();
                    collapseNow();
                    openSheet('thought');
                  }}
                  className="cursor-pointer rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] text-[#E5E5EA] hover:bg-white/[0.16]"
                >
                  杂念速记
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={(e) => {
                    e.stopPropagation();
                    collapseNow();
                    void openSnipCapture();
                  }}
                  className="flex cursor-pointer items-center gap-1 rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] text-[#E5E5EA] hover:bg-white/[0.16]"
                >
                  <Scissors className="h-3 w-3" />
                  <span>截屏答疑 (Alt+A)</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={(e) => {
                    e.stopPropagation();
                    collapseNow();
                    openSheet('mistake', {
                      prefill: { subject: activeFocus?.subject ?? 'math1' }
                    });
                  }}
                  className="cursor-pointer rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] text-[#E5E5EA] hover:bg-white/[0.16]"
                >
                  收为错题
                </motion.button>
                {activeFocus && (
                  <motion.button
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    onClick={(e) => {
                      e.stopPropagation();
                      pinOpen();
                      const nextLecture = !guardConfig.lectureMode;
                      updateGuardConfig({ lectureMode: nextLecture });
                      showToast(
                        nextLecture
                          ? '已开启网课模式：看 B站/网盘/播放器 网课不再拦截'
                          : '已关闭网课模式：将严格监测非学习视频页'
                      );
                    }}
                    className="ml-auto flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium"
                    style={
                      guardConfig.lectureMode
                        ? { background: 'rgba(10, 132, 255, 0.24)', color: '#64B5FF' }
                        : { background: 'rgba(255, 255, 255, 0.08)', color: '#AEAEB2' }
                    }
                  >
                    <ShieldAlert className="h-3 w-3" />
                    <span>{guardConfig.lectureMode ? '网课模式 · 开' : '网课模式 · 关'}</span>
                  </motion.button>
                )}
              </div>
            </div>
          ) : (
            /* State 1: Sleek Collapsed Pill (Click to immediately expand & pin, or hover 110ms) */
            <button
              type="button"
              onClick={pinOpen}
              data-island-state="collapsed"
              className="flex w-full cursor-pointer items-center justify-between gap-2.5 px-4 py-2 text-left"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-[7px] w-[7px] shrink-0 rounded-full"
                  style={{
                    background: activeFocus?.paused ? '#FF9F0A' : '#0A84FF'
                  }}
                />
                <span className="max-w-[116px] truncate text-[13px] font-medium text-[#F5F5F7]">
                  {activeFocus ? subjectNames[activeFocus.subject] : '休息中'}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="kf-tabular text-[14px] font-semibold text-white">
                  {formatClock(remaining)}
                </span>
                <svg width="16" height="16" viewBox="0 0 16 16" className="-rotate-90">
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
                    strokeDashoffset={2 * Math.PI * 6 * (1 - pct)}
                  />
                </svg>
              </div>
            </button>
          )}
        </motion.div>
      </div>
    </div>
  );
}
