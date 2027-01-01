import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  ShieldAlert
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

  const [hovered, setHovered] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [smtc, setSmtc] = useState<SmtcStatus>({
    available: false,
    isPlaying: false,
    title: '',
    artist: '',
    sourceApp: ''
  });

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
  if (!isVisible) return null;

  const remaining = activeFocus
    ? Math.max(0, activeFocus.plannedSeconds - activeFocus.elapsedSeconds)
    : breakCountdownSeconds;
  const pct = activeFocus
    ? Math.min(1, activeFocus.elapsedSeconds / Math.max(1, activeFocus.plannedSeconds))
    : 1 - breakCountdownSeconds / 300;
  const isExpanded = (hovered || dragActive) && !isWarning && !isAiRelayActive;
  const mediaPlaying = smtc.isPlaying || noisePreset !== 'off';

  const warningCountdown = isGuardWarning ? guardSnapshot.warningRemaining : 11;

  const mediaLabel =
    smtc.available && smtc.title
      ? `${smtc.title}${smtc.artist ? ` · ${smtc.artist}` : ''}`
      : noisePreset === 'rain'
      ? '图书馆细雨 · 本地合成白噪音'
      : noisePreset === 'library'
      ? '深夜自习室 · 本地环境底噪'
      : 'SMTC 媒体就绪 · 可切白噪音';

  return (
    <div className="no-drag pointer-events-none fixed left-[232px] right-0 top-3 z-40 flex justify-center">
      <motion.div
        layout
        transition={ISLAND_SPRING}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        animate={isWarning ? { x: [0, -4, 4, -3, 3, 0] } : { x: 0 }}
        className={`kf-island pointer-events-auto overflow-hidden text-white ${
          isWarning ? 'kf-island-warning' : dragActive ? 'kf-island-drag' : ''
        }`}
        style={{
          borderRadius: isExpanded ? 30 : 9999,
          width: dragActive
            ? 450
            : isAiRelayActive
            ? 560
            : isExpanded
            ? 536
            : isWarning
            ? 410
            : 'auto',
          minWidth: isExpanded ? 460 : 210
        }}
      >
        <AnimatePresence initial={false}>
          {/* State 4: Drag-and-Drop Image Swallow */}
          {dragActive ? (
            <motion.div
              key="drag"
              initial={{ opacity: 0.4 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12 }}
              className="p-4"
            >
              <div
                className="flex flex-col items-center justify-center gap-1.5 rounded-[18px] px-5 py-6 text-center"
                style={{
                  background: 'rgba(10, 132, 255, 0.12)',
                  border: '1px dashed rgba(10, 132, 255, 0.55)'
                }}
              >
                <Upload className="h-5 w-5 text-[#64B5FF]" strokeWidth={1.7} />
                <div className="text-[14px] font-medium text-white">松手收容题目截图</div>
                <div className="text-[11px] text-[#8E8E93]">
                  自动继承「{subjectNames[activeFocus?.subject ?? 'math1']}」并归档至艾宾浩斯错题队列
                </div>
              </div>
            </motion.div>
          ) : isWarning ? (
            /* State 3: 15s Subtle Amber Micro-Shake Warning (Real Guard or Preview) */
            <motion.div
              key="warn"
              initial={{ opacity: 0.6 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12 }}
              className="flex items-center justify-between gap-3 px-4 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF9F0A]" />
                <span className="truncate text-[13px] text-[#F5F5F7]">
                  {warningCountdown} 秒后开启专注锁，回来继续吧
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="kf-tabular text-[13px] font-semibold text-[#FF9F0A]">
                  00:{String(warningCountdown).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => void allowCurrentOffenderAsStudy()}
                  className="rounded-full bg-[#0A84FF]/28 px-2.5 py-0.5 text-[11px] font-medium text-[#7CC0FF] hover:bg-[#0A84FF]/40"
                >
                  这是网课，放行
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isGuardWarning) void simulateGuardEscalation('monitoring');
                    else toggleIslandWarningPreview();
                  }}
                  className="rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] text-white hover:bg-white/20"
                >
                  已切回
                </button>
              </div>
            </motion.div>
          ) : isAiRelayActive && aiRelay ? (
            /* State 5: Zero-Cost Web Flagship AI 2-Step Clipboard Relay + 1-Click Mistake Flowback */
            <motion.div
              key="ai-relay"
              initial={{ opacity: 0.6 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12 }}
              className="flex items-center justify-between gap-2.5 px-4 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#64B5FF]" />
                <span className="truncate text-[12px] text-[#F5F5F7]">
                  {aiRelay.step === 'image_copied'
                    ? `已复制题目图 → Ctrl+V 贴图后，点此切「${aiRelay.scenarioLabel}」提示词`
                    : `已切为「${aiRelay.scenarioLabel}」提示词 → Ctrl+V 发送，听懂后收为错题`}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {aiRelay.step === 'image_copied' ? (
                  <motion.button
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    onClick={() => void switchAiRelayToPrompt()}
                    className="rounded-full bg-[#0A84FF] px-3 py-1 text-[11px] font-medium text-white"
                  >
                    切提示词 (Alt+V)
                  </motion.button>
                ) : (
                  <motion.button
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    onClick={flowbackAiRelayToMistake}
                    className="rounded-full bg-[#0A84FF] px-3 py-1 text-[11px] font-medium text-white"
                  >
                    收为错题
                  </motion.button>
                )}

                {aiRelay.step === 'image_copied' && (
                  <motion.button
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    onClick={flowbackAiRelayToMistake}
                    className="rounded-full bg-white/12 px-2.5 py-1 text-[11px] text-[#E5E5EA] hover:bg-white/20"
                  >
                    收为错题
                  </motion.button>
                )}

                <button
                  type="button"
                  onClick={dismissAiRelay}
                  title="关闭接力提示"
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-white/8 text-[#AEAEB2] hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </motion.div>
          ) : isExpanded ? (
            /* State 2: Expanded Hover Pill (Timer + SMTC Waveform + White Noise + Phase 2 Controls) */
            <motion.div
              key="expanded"
              initial={{ opacity: 0.6 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12 }}
              className="flex flex-col gap-3.5 px-5 py-4"
            >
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
                        ? '已暂停 · 随时可继续'
                        : guardSnapshot.hostsActive
                        ? 'Win32 监督 + hosts 屏蔽运行中 · 拖拽图片可收容错题'
                        : 'Win32 前台窗口监督运行中 · 拖拽图片可收容错题'
                      : '杂念暂存箱已就绪，可顺手清理待办'}
                  </div>
                </div>

                <div className="kf-tabular text-[28px] font-light leading-none tracking-tight text-white">
                  {formatClock(remaining)}
                </div>

                {activeFocus && (
                  <div className="flex items-center gap-1.5">
                    <motion.button
                      type="button"
                      whileTap={TAP_FEEDBACK}
                      onClick={togglePauseFocus}
                      title={activeFocus.paused ? '继续' : '暂停'}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/20"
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
                      onClick={() => finishFocus(false)}
                      title="完成本轮专注"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0A84FF]/25 text-[#64B5FF] hover:bg-[#0A84FF]/35"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={TAP_FEEDBACK}
                      onClick={() => finishFocus(true, '主动中断专注')}
                      title="中断专注（将触发低阻力检测与红标留痕）"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/8 text-[#8E8E93] hover:text-[#FF453A]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </motion.button>
                  </div>
                )}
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
                    onClick={() => void sendSmtcAction('prev')}
                    title="上一首 (SMTC)"
                    className="hover:text-white"
                  >
                    <SkipBack className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (smtc.available) void sendSmtcAction('toggle');
                      else cycleNoise();
                    }}
                    title="播放 / 暂停"
                    className="hover:text-white"
                  >
                    {mediaPlaying ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void sendSmtcAction('next')}
                    title="下一首 (SMTC)"
                    className="hover:text-white"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </button>
                </div>

                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={cycleNoise}
                  className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px]"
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
                  onClick={() => openSheet('thought')}
                  className="rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] text-[#E5E5EA] hover:bg-white/[0.14]"
                >
                  杂念速记
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={() => void openSnipCapture()}
                  className="flex items-center gap-1 rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] text-[#E5E5EA] hover:bg-white/[0.14]"
                >
                  <Scissors className="h-3 w-3" />
                  <span>截屏答疑 (Alt+A)</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={() =>
                    openSheet('mistake', {
                      prefill: { subject: activeFocus?.subject ?? 'math1' }
                    })
                  }
                  className="rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] text-[#E5E5EA] hover:bg-white/[0.14]"
                >
                  收为错题
                </motion.button>
                {activeFocus && (
                  <motion.button
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    onClick={() => {
                      const nextLecture = !guardConfig.lectureMode;
                      updateGuardConfig({ lectureMode: nextLecture });
                      showToast(
                        nextLecture
                          ? '已开启网课模式：看 B站/网盘/播放器 网课不再拦截'
                          : '已关闭网课模式：将严格监测非学习视频页'
                      );
                    }}
                    className="ml-auto flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium"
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
            </motion.div>
          ) : (
            /* State 1: Sleek Collapsed Pill */
            <motion.div
              key="collapsed"
              initial={{ opacity: 0.6 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12 }}
              className="flex items-center gap-2.5 px-4 py-2"
            >
              <span className="h-[7px] w-[7px] rounded-full bg-[#0A84FF]" />
              <span className="max-w-[140px] truncate text-[13px] font-medium text-[#F5F5F7]">
                {activeFocus ? subjectNames[activeFocus.subject] : '休息中'}
              </span>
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
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
