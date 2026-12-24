import { useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useKyanStore, computeDashboardMetrics } from './store/useKyanStore';
import { isGitHubSyncConfigured } from './lib/githubSync';
import { subscribePlanProfileRealtime } from './lib/supabase';
import {
  isTauriRuntime,
  listenAltF4BlockedEvent,
  listenGuardStateEvent,
  listenPromptRelayEvent,
  listenSnipTriggerEvent,
  listenSpotlightEvent,
  setNativeVibrancy
} from './lib/tauriBridge';
import { Sidebar } from './components/Sidebar';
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
    toastMessage
  } = store;

  const diurnal = useMemo(() => getDiurnalBucket(), []);
  const { dayPlan, dayStatus, lag, shelvedGap, mathGuard } = computeDashboardMetrics(store);

  // Automatic real-date anchoring on startup + silent midnight rollover + silent OTA check
  useEffect(() => {
    syncToTodayAndAutoHeal(false);
    void checkOtaUpdate(true);
    const midnightWatch = window.setInterval(() => {
      syncToTodayAndAutoHeal(false);
    }, 60_000);
    return () => window.clearInterval(midnightWatch);
  }, [syncToTodayAndAutoHeal, checkOtaUpdate]);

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

  // Sync HTML data-theme & diurnal attributes + Windows 11 native Mica/Acrylic vibrancy
  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const resolvedDark = themeMode === 'dark' || (themeMode === 'system' && prefersDark);
    document.documentElement.setAttribute('data-theme', resolvedDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-diurnal', diurnal.key);
    void setNativeVibrancy(resolvedDark);
  }, [themeMode, diurnal.key]);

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

  // Global keyboard shortcuts (Alt+Space Spotlight, Alt+A Snip AI Bridge, Alt+V Prompt Relay)
  // + Native Tauri v2 event bridge listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.altKey && e.code === 'Space') || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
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
      listenAltF4BlockedEvent(() =>
        showToast('专注锁已拦截 Alt+F4：请点击「回到学习」或等待 30 秒冷静期填写放弃理由')
      )
    ]).then((fns) => {
      unlisteners.push(...fns);
    });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      for (const fn of unlisteners) fn();
    };
  }, [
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

  return (
    <div className="relative flex h-full w-full overflow-hidden">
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
