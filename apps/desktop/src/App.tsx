import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useKyanStore, computeDashboardMetrics } from './store/useKyanStore';
import { isGitHubSyncConfigured } from './lib/githubSync';
import { subscribePlanProfileRealtime } from './lib/supabase';
import {
  emitIslandStateNative,
  getWindowStateNative,
  isTauriRuntime,
  listenAltF4BlockedEvent,
  listenGuardStateEvent,
  listenIslandActionEvent,
  listenPromptRelayEvent,
  listenSnipTriggerEvent,
  listenSpotlightEvent,
  listenToggleMiniEvent,
  listenWindowStateEvent,
  sendWindowsNotificationNative,
  setClipboardWatchEnabledNative,
  setNativeVibrancy,
  setTaskbarFocusProgressNative,
  setWindowFullscreenNative,
  setWindowMiniModeNative,
  showMainWindowNative,
  toggleIslandVisibleNative,
  toggleWindowFullscreenNative,
  toggleWindowMaximizeNative,
  updateTrayTooltipNative,
  type IslandSyncPayload,
  type WindowStateSnapshot
} from './lib/tauriBridge';
import { AI_PRESET_SCENARIOS } from './lib/aiPrompts';
import { Sidebar } from './components/Sidebar';
import { WindowTitleBar } from './components/WindowTitleBar';
import { MiniFloatingPill } from './components/MiniFloatingPill';
import { TodayDashboard } from './components/TodayDashboard';
import { PlannerView } from './components/PlannerView';
import { MistakesView } from './components/MistakesView';
import { ReviewView } from './components/ReviewView';
import { DynamicIsland } from './components/DynamicIsland';
import { SpotlightModal } from './components/SpotlightModal';
import { ScreenTimeBlocker } from './components/ScreenTimeBlocker';
import { SnipOverlay } from './components/SnipOverlay';
import { MistakeSheet } from './components/sheets/MistakeSheet';
import { ThoughtDumpSheet } from './components/sheets/ThoughtDumpSheet';
import { MicroStartSheet } from './components/sheets/MicroStartSheet';
import { RolloverSheet } from './components/sheets/RolloverSheet';
import { ShelveReflowSheet } from './components/sheets/ShelveReflowSheet';
import { PlanImportSheet } from './components/sheets/PlanImportSheet';
import { SettingsSheet } from './components/sheets/SettingsSheet';
import { UpdateSheet } from './components/sheets/UpdateSheet';
import { WorkspaceBindingSheet } from './components/sheets/WorkspaceBindingSheet';
import { ActiveDrillSheet } from './components/sheets/ActiveDrillSheet';
import { ExamPacerSheet } from './components/sheets/ExamPacerSheet';
import { StuckTimerSheet } from './components/sheets/StuckTimerSheet';
import { FeynmanSheet } from './components/sheets/FeynmanSheet';
import { IOS_SPRING } from './lib/motion';

function getDiurnalBucket(): { key: 'morning' | 'afternoon' | 'night'; label: string } {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { key: 'morning', label: '晨间色温' };
  if (h >= 12 && h < 19) return { key: 'afternoon', label: '午后色温' };
  return { key: 'night', label: '深夜色温' };
}

export function App() {
  const store = useKyanStore();
  const {
    activeTab,
    themeMode,
    activeFocus,
    breakCountdownSeconds,
    guardSnapshot,
    aiRelay,
    tickFocusSecond,
    tickGuardSecond,
    syncGuardSnapshotFromNative,
    syncToTodayAndAutoHeal,
    setSpotlightOpen,
    openSnipCapture,
    switchAiRelayToPrompt,
    checkOtaUpdate,
    githubSyncConfig,
    supabaseConfig,
    checkRemoteSyncPulse,
    pullCloudPlanSnapshot,
    applyRemotePlanProfile,
    showToast,
    spotlightOpen,
    toastMessage,
    getSubjectNames,
    activeDrillCard,
    clipboardWatchEnabled,
    autoDrillMinutes,
    guardConfig
  } = store;

  const [winState, setWinState] = useState<WindowStateSnapshot>({
    isMaximized: false,
    isFullscreen: false,
    isAlwaysOnTop: false
  });
  const [miniMode, setMiniMode] = useState(false);
  const [mainFocused, setMainFocused] = useState(() =>
    typeof document !== 'undefined' ? document.hasFocus() && !document.hidden : true
  );
  const [osDark, setOsDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  const prevWarnStageRef = useRef(guardSnapshot.stage);

  const handleToggleMaximize = useCallback(async () => {
    const next = await toggleWindowMaximizeNative();
    setWinState(next);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const next = await toggleWindowFullscreenNative();
    setWinState(next);
  }, []);

  const handleToggleMiniMode = useCallback(
    async (explicit?: boolean) => {
      if (isTauriRuntime()) {
        await toggleIslandVisibleNative();
        return;
      }
      const target = typeof explicit === 'boolean' ? explicit : !miniMode;
      const next = await setWindowMiniModeNative(target);
      setMiniMode(target);
      setWinState(next);
    },
    [miniMode]
  );

  const diurnal = useMemo(() => getDiurnalBucket(), []);
  const { dayPlan, dayStatus, lag, shelvedGap, mathGuard, lecturePractice } = computeDashboardMetrics(store);

  // Listen to real-time Windows 11 OS Dark/Light Theme changes + Browser Fullscreen changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMqChange = (e: MediaQueryListEvent) => setOsDark(e.matches);
    mq.addEventListener('change', onMqChange);

    const onFsChange = () => {
      if (!isTauriRuntime()) {
        setWinState((prev) => ({ ...prev, isFullscreen: Boolean(document.fullscreenElement) }));
      }
    };
    const onWinFocus = () => setMainFocused(true);
    const onWinBlur = () => setMainFocused(false);
    const onVis = () => setMainFocused(!document.hidden && document.hasFocus());

    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('focus', onWinFocus);
    window.addEventListener('blur', onWinBlur);
    document.addEventListener('visibilitychange', onVis);
    void getWindowStateNative().then(setWinState);

    return () => {
      mq.removeEventListener('change', onMqChange);
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('focus', onWinFocus);
      window.removeEventListener('blur', onWinBlur);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Automatic real-date anchoring on startup + silent midnight rollover + silent OTA check + Win11 clipboard watch sync
  useEffect(() => {
    syncToTodayAndAutoHeal(false);
    void checkOtaUpdate(true);
    void setClipboardWatchEnabledNative(clipboardWatchEnabled);
    const midnightWatch = window.setInterval(() => {
      syncToTodayAndAutoHeal(false);
    }, 60_000);
    return () => window.clearInterval(midnightWatch);
  }, [syncToTodayAndAutoHeal, checkOtaUpdate, clipboardWatchEnabled]);

  // Scheduled active-recall flashcard pop-up into the floating Island
  useEffect(() => {
    if (!autoDrillMinutes || autoDrillMinutes <= 0) return;
    const ms = autoDrillMinutes * 60_000;
    const id = window.setInterval(() => {
      const s = useKyanStore.getState();
      if (s.guardSnapshot.stage === 'locked_30s' || s.activeDrillCard) return;
      s.triggerActiveDrill(s.activeFocus?.subject, false);
    }, ms);
    return () => window.clearInterval(id);
  }, [autoDrillMinutes]);

  // Build & push live snapshot to the independent always-on-top Floating Island window
  const pushIslandSync = useCallback(() => {
    if (!isTauriRuntime()) return;
    const s = useKyanStore.getState();
    const subjectNames = s.getSubjectNames();
    const pendingCore = dayPlan.tasks.find((t) => t.tier === 'core' && t.status !== 'completed');
    const dueCount = dayPlan.tasks.filter(
      (t) => t.tier === 'ebbinghaus' && t.status !== 'completed'
    ).length;

    const payload: IslandSyncPayload = {
      mainFocused,
      activeFocus: s.activeFocus
        ? {
            subject: s.activeFocus.subject,
            subjectLabel: subjectNames[s.activeFocus.subject],
            taskTitle: s.activeFocus.taskTitle,
            remainingSeconds: Math.max(0, s.activeFocus.plannedSeconds - s.activeFocus.elapsedSeconds),
            progress: Math.min(
              1,
              s.activeFocus.elapsedSeconds / Math.max(1, s.activeFocus.plannedSeconds)
            ),
            paused: s.activeFocus.paused
          }
        : null,
      breakCountdownSeconds: s.breakCountdownSeconds,
      nextTask: pendingCore
        ? {
            id: pendingCore.id,
            subject: pendingCore.subject,
            subjectLabel: subjectNames[pendingCore.subject],
            title: pendingCore.title,
            minutes: Math.min(pendingCore.estimatedMinutes, 60),
            hasBindings: s.getResourcesForTask(pendingCore.subject, pendingCore.unitKey).length > 0
          }
        : null,
      dueMistakeCount: dueCount,
      lectureMode: s.guardConfig.lectureMode ?? true,
      guardWarning: {
        active: s.guardSnapshot.stage === 'warning_15s',
        remaining: s.guardSnapshot.warningRemaining,
        offender: s.guardSnapshot.offenderTitle || s.guardSnapshot.offenderProcess || ''
      },
      aiRelay: s.aiRelay
        ? { step: s.aiRelay.step, scenarioLabel: s.aiRelay.scenarioLabel }
        : null,
      activeDrill: s.activeDrillCard
    };
    void emitIslandStateNative(payload);
  }, [dayPlan.tasks, mainFocused]);

  useEffect(() => {
    pushIslandSync();
  }, [
    pushIslandSync,
    mainFocused,
    activeFocus,
    breakCountdownSeconds,
    guardSnapshot,
    guardConfig.lectureMode,
    aiRelay,
    activeDrillCard
  ]);

  // Zero-touch Adaptive Cross-Device Pulse Sync via GitHub Private Repo (`sync-pulse.json`, ETag/304 = 0 quota)
  // Auto-pulls within 1-4s whenever Android pushes a change, and checks immediately on focus/visibility/online!
  useEffect(() => {
    if (!isGitHubSyncConfigured(githubSyncConfig)) return;
    let cancelled = false;
    let timerId: number | null = null;

    const runCheck = async (force = false) => {
      if (cancelled) return;
      const backoffMs = await checkRemoteSyncPulse(force);
      if (cancelled) return;
      const baseMs = document.visibilityState === 'visible' ? 4_000 : 12_000;
      const nextDelay = backoffMs ? Math.max(backoffMs, baseMs) : baseMs;
      timerId = window.setTimeout(() => void runCheck(false), nextDelay);
    };

    const triggerNow = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      void runCheck(false);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') triggerNow();
    };

    void runCheck(true);
    window.addEventListener('focus', triggerNow);
    window.addEventListener('online', triggerNow);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      window.removeEventListener('focus', triggerNow);
      window.removeEventListener('online', triggerNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    githubSyncConfig.repo,
    githubSyncConfig.token,
    githubSyncConfig.branch,
    checkRemoteSyncPulse
  ]);

  // Optional Secondary Sync via Supabase Realtime
  useEffect(() => {
    if (!supabaseConfig.url || !supabaseConfig.anonKey || !supabaseConfig.userId) return;
    void pullCloudPlanSnapshot(true);
    const unsubscribe = subscribePlanProfileRealtime(supabaseConfig, (row) => {
      applyRemotePlanProfile(row);
    });
    return () => unsubscribe();
  }, [
    supabaseConfig.url,
    supabaseConfig.anonKey,
    supabaseConfig.userId,
    pullCloudPlanSnapshot,
    applyRemotePlanProfile
  ]);

  // Sync HTML data-theme & diurnal attributes + Windows 11 native DWM Mica/Dark Mode/Corners
  useEffect(() => {
    const resolvedDark = themeMode === 'dark' || (themeMode === 'system' && osDark);
    document.documentElement.setAttribute('data-theme', resolvedDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-diurnal', diurnal.key);
    void setNativeVibrancy(resolvedDark);
  }, [themeMode, osDark, diurnal.key]);

  // Sync Windows 11 Taskbar Progress Bar (ITaskbarList3) + System Tray Live Countdown Tooltip
  useEffect(() => {
    if (!isTauriRuntime()) return;
    if (guardSnapshot.stage === 'locked_30s') {
      void setTaskbarFocusProgressNative('error', 100, 100);
      void updateTrayTooltipNative('KyanFocus · 专注限额已触发');
      return;
    }
    if (activeFocus) {
      const rem = Math.max(0, activeFocus.plannedSeconds - activeFocus.elapsedSeconds);
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = String(rem % 60).padStart(2, '0');
      const state =
        guardSnapshot.stage === 'warning_15s' || activeFocus.paused ? 'paused' : 'normal';
      void setTaskbarFocusProgressNative(state, activeFocus.elapsedSeconds, activeFocus.plannedSeconds);
      if (activeFocus.elapsedSeconds === 0 || activeFocus.elapsedSeconds % 5 === 0 || activeFocus.paused) {
        const subj = getSubjectNames()[activeFocus.subject];
        void updateTrayTooltipNative(
          `KyanFocus · ${subj} ${activeFocus.paused ? '(已暂停) ' : ''}剩余 ${mm}:${ss}`
        );
      }
      return;
    }
    void setTaskbarFocusProgressNative('none', 0, 100);
    void updateTrayTooltipNative('KyanFocus · Windows 11 考研专注监督');
  }, [activeFocus, guardSnapshot.stage, getSubjectNames]);

  // Native Windows 11 Toast Notification when 15s warning triggers while KyanFocus is hidden/backgrounded
  useEffect(() => {
    if (prevWarnStageRef.current !== 'warning_15s' && guardSnapshot.stage === 'warning_15s') {
      if (document.hidden && isTauriRuntime()) {
        void sendWindowsNotificationNative(
          'KyanFocus · 15 秒后开启专注锁',
          `检测到窗口「${guardSnapshot.offenderTitle || guardSnapshot.offenderProcess || '非学习窗口'}」· 若在看网课可点击灵动岛「这是网课，放行」`
        );
      }
    }
    prevWarnStageRef.current = guardSnapshot.stage;
  }, [guardSnapshot.stage, guardSnapshot.offenderTitle, guardSnapshot.offenderProcess]);

  // 1 Hz timer tick for active focus or break countdown
  useEffect(() => {
    if (!activeFocus && breakCountdownSeconds <= 0) return;
    const id = window.setInterval(() => tickFocusSecond(), 1000);
    return () => window.clearInterval(id);
  }, [activeFocus, breakCountdownSeconds, tickFocusSecond]);

  // 1 Hz guard timer tick in browser preview (native Tauri runtime pushes ticks from Rust monitor thread)
  useEffect(() => {
    if (isTauriRuntime()) return;
    if (guardSnapshot.stage !== 'warning_15s' && guardSnapshot.stage !== 'locked_30s') return;
    const id = window.setInterval(() => tickGuardSecond(), 1000);
    return () => window.clearInterval(id);
  }, [guardSnapshot.stage, tickGuardSecond]);

  // Global keyboard shortcuts (F11 Fullscreen, Alt+M Mini Island, Alt+Space Spotlight, Alt+A Snip, Alt+V Relay)
  // + Native Tauri v2 event bridge listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        void handleToggleFullscreen();
      } else if (e.key === 'Escape' && winState.isFullscreen && guardSnapshot.stage !== 'locked_30s') {
        e.preventDefault();
        void setWindowFullscreenNative(false).then(setWinState);
      } else if (e.altKey && e.code === 'KeyM') {
        e.preventDefault();
        void handleToggleMiniMode();
      } else if (e.altKey && e.code === 'KeyR') {
        e.preventDefault();
        useKyanStore.getState().triggerActiveDrill(undefined, true);
      } else if ((e.altKey && e.code === 'Space') || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setSpotlightOpen(!spotlightOpen);
      } else if (e.altKey && e.code === 'KeyA') {
        e.preventDefault();
        void openSnipCapture();
      } else if (e.altKey && e.code === 'KeyV' && aiRelay) {
        e.preventDefault();
        void switchAiRelayToPrompt();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const unlisteners: Array<() => void> = [];
    void Promise.all([
      listenSpotlightEvent(() => setSpotlightOpen(true)),
      listenSnipTriggerEvent(() => void openSnipCapture()),
      listenPromptRelayEvent(() => void switchAiRelayToPrompt()),
      listenGuardStateEvent((snap) => syncGuardSnapshotFromNative(snap)),
      listenWindowStateEvent((st) => setWinState(st)),
      listenToggleMiniEvent(() => void handleToggleMiniMode()),
      listenIslandActionEvent((action) => {
        const s = useKyanStore.getState();
        switch (action.type) {
          case 'request_sync':
            pushIslandSync();
            break;
          case 'toggle_focus':
            if (s.activeFocus) {
              s.togglePauseFocus();
            } else {
              const pending = s
                .getSelectedDayPlan()
                .tasks.find((t) => t.tier === 'core' && t.status !== 'completed');
              if (pending) void s.launchTaskWorkspaceAndFocus(pending);
              else s.startFocus({ title: '数学一专项专注', subject: 'math1', minutes: 50 });
            }
            break;
          case 'finish_focus':
            s.finishFocus(false);
            break;
          case 'start_next_task': {
            const pending = s
              .getSelectedDayPlan()
              .tasks.find((t) => t.tier === 'core' && t.status !== 'completed');
            if (pending) void s.launchTaskWorkspaceAndFocus(pending);
            else s.startFocus({ title: '专注学习', subject: 'math1', minutes: 50 });
            break;
          }
          case 'toggle_lecture_mode':
            s.updateGuardConfig({ lectureMode: !(s.guardConfig.lectureMode ?? true) });
            break;
          case 'allow_offender':
            void s.allowCurrentOffenderAsStudy();
            break;
          case 'dismiss_warning':
            void s.simulateGuardEscalation('monitoring');
            break;
          case 'add_thought':
            s.addThought(action.content);
            break;
          case 'trigger_drill':
            s.triggerActiveDrill(s.activeFocus?.subject, false);
            break;
          case 'grade_drill':
            s.gradeActiveDrill(action.cardId, action.kind, action.mastery);
            break;
          case 'dismiss_drill':
            s.dismissActiveDrill();
            break;
          case 'clipboard_to_ai': {
            const scenario =
              AI_PRESET_SCENARIOS.find((sc) => sc.id === action.scenarioId) ??
              AI_PRESET_SCENARIOS[0];
            void s.startAiClipboardRelay({ croppedDataUrl: action.dataUrl, scenario });
            break;
          }
          case 'clipboard_to_mistake':
            s.openSheet('mistake', {
              image: action.dataUrl,
              prefill: { subject: s.activeFocus?.subject ?? 'math1' }
            });
            void showMainWindowNative();
            break;
          case 'relay_switch_prompt':
            void s.switchAiRelayToPrompt();
            break;
          case 'relay_flowback_mistake':
            s.flowbackAiRelayToMistake();
            void showMainWindowNative();
            break;
          case 'relay_dismiss':
            s.dismissAiRelay();
            break;
        }
      }),
      listenAltF4BlockedEvent(() =>
        showToast('专注锁已拦截 Alt+F4：请点击「回到学习」或「这是网课，立即放行」')
      )
    ]).then((fns) => {
      unlisteners.push(...fns);
    });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      for (const fn of unlisteners) fn();
    };
  }, [
    handleToggleFullscreen,
    handleToggleMiniMode,
    winState.isFullscreen,
    guardSnapshot.stage,
    setSpotlightOpen,
    spotlightOpen,
    openSnipCapture,
    switchAiRelayToPrompt,
    aiRelay,
    syncGuardSnapshotFromNative,
    showToast
  ]);

  const pendingCoreCount = dayPlan.tasks.filter(
    (t) => t.tier === 'core' && t.status !== 'completed'
  ).length;
  const dueMistakeCount = dayPlan.tasks.filter(
    (t) => t.tier === 'ebbinghaus' && t.status !== 'completed'
  ).length;

  if (miniMode && guardSnapshot.stage !== 'locked_30s') {
    return (
      <div className="h-full w-full overflow-hidden">
        <MiniFloatingPill onExitMiniMode={() => void handleToggleMiniMode(false)} />
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full overflow-hidden">
      {/* Native Windows 11 Top-Right Caption Controls (Mini, Fullscreen F11, Min, Max/Restore, Tray Close) + Drag Strip */}
      <WindowTitleBar
        winState={winState}
        onToggleMaximize={() => void handleToggleMaximize()}
        onToggleFullscreen={() => void handleToggleFullscreen()}
        onEnterMiniMode={() => void handleToggleMiniMode(true)}
      />

      {/* Persistent Top-Center Dynamic Island 2.0 (Timer, SMTC, 15s Amber Warning, 2-Step AI Relay) */}
      <DynamicIsland />

      {/* Left Vibrancy Sidebar (232px) */}
      <Sidebar
        daysUntilExam={dayPlan.daysUntilExam}
        phaseName={dayPlan.phaseName}
        dayIndex={dayPlan.dayIndex}
        pendingCoreCount={pendingCoreCount}
        dueMistakeCount={dueMistakeCount}
        upcomingMilestones={dayPlan.upcomingMilestones}
      />

      {/* Main Content Workspace */}
      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {activeTab === 'today' && (
          <TodayDashboard
            dayPlan={dayPlan}
            dayStatus={dayStatus}
            lagAlerts={lag.alerts}
            shelvedGap={shelvedGap}
            mathGuard={mathGuard}
            lecturePractice={lecturePractice}
            diurnalLabel={diurnal.label}
          />
        )}
        {activeTab === 'planner' && <PlannerView />}
        {activeTab === 'mistakes' && <MistakesView />}
        {activeTab === 'review' && <ReviewView />}
      </main>

      {/* Spotlight Local Command Bar (Alt + Space) */}
      <SpotlightModal />

      {/* Phase 2: Global Alt+A Snip Overlay + Screen Time Frosted Blocker */}
      <SnipOverlay />
      <ScreenTimeBlocker />

      {/* Apple HIG Bottom Sheets */}
      <MistakeSheet />
      <ThoughtDumpSheet />
      <MicroStartSheet />
      <RolloverSheet />
      <ShelveReflowSheet />
      <PlanImportSheet />
      <SettingsSheet />
      <UpdateSheet />
      <WorkspaceBindingSheet />
      <ActiveDrillSheet />
      <ExamPacerSheet />
      <StuckTimerSheet />
      <FeynmanSheet />

      {/* Whisper-quiet Floating Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={IOS_SPRING}
            className="pointer-events-none fixed bottom-6 left-1/2 z-[95] -translate-x-1/2 rounded-full px-4 py-2 text-[12px] font-medium text-white shadow-lg"
            style={{ background: 'rgba(15, 15, 18, 0.92)' }}
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
