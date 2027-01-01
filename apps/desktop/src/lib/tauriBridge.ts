/**
 * Safe Tauri v2 IPC Bridge with graceful fallback when running in standard browser preview.
 * Covers Phase 1 (SMTC, Vibrancy, Window) + Phase 2 (Win32 Focus Guard, Safe Hosts, Alt+A Snip,
 * Clipboard Image/Text Relay, External Web AI Opener, Pre-OTA Safe Teardown).
 */

import {
  buildDevPreviewCaptureCanvas,
  copyPngDataUrlBrowserFallback,
  copyTextBrowserFallback
} from './aiPrompts';

export interface SmtcStatus {
  available: boolean;
  isPlaying: boolean;
  title: string;
  artist: string;
  sourceApp: string;
}

export interface GuardConfigPayload {
  enabled: boolean;
  strictMode: boolean;
  lectureMode: boolean;
  whitelistProcesses: string[];
  studyKeywords: string[];
  distractionKeywords: string[];
  blockedDomains: string[];
  enableHostsGuard: boolean;
}

export interface GuardSnapshot {
  active: boolean;
  stage: 'idle' | 'monitoring' | 'warning_15s' | 'locked_30s';
  offFocusSeconds: number;
  warningRemaining: number;
  cooldownRemaining: number;
  offenderProcess: string;
  offenderTitle: string;
  hostsActive: boolean;
  hostsMessage: string;
}

export interface RunningWindowApp {
  processName: string;
  windowTitle: string;
  pid: number;
}

export interface ScreenCapturePayload {
  width: number;
  height: number;
  dataUrl: string;
}

export interface SafeRestartReport {
  hostsRestored: boolean;
  lockCleared: boolean;
  message: string;
}

export interface WindowStateSnapshot {
  isMaximized: boolean;
  isFullscreen: boolean;
  isAlwaysOnTop: boolean;
}

export interface AutostartStatus {
  enabled: boolean;
  supported: boolean;
  executablePath: string;
  message: string;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  if (!isTauriRuntime()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<T>(cmd, args);
  } catch {
    return null;
  }
}

export async function getSmtcStatus(): Promise<SmtcStatus> {
  const res = await tauriInvoke<SmtcStatus>('get_smtc_status');
  if (res) return res;
  return {
    available: false,
    isPlaying: false,
    title: '',
    artist: '',
    sourceApp: ''
  };
}

export async function sendSmtcAction(action: 'toggle' | 'next' | 'prev'): Promise<boolean> {
  const res = await tauriInvoke<boolean>('smtc_media_action', { action });
  return Boolean(res);
}

export async function setNativeVibrancy(dark: boolean): Promise<void> {
  await tauriInvoke('set_window_vibrancy_mode', { dark });
}

export async function setWindowTopmost(topmost: boolean): Promise<void> {
  await tauriInvoke('set_window_topmost', { topmost });
}

export async function getWindowStateNative(): Promise<WindowStateSnapshot> {
  const res = await tauriInvoke<WindowStateSnapshot>('get_window_state');
  if (res) return res;
  return {
    isMaximized: false,
    isFullscreen: typeof document !== 'undefined' && Boolean(document.fullscreenElement),
    isAlwaysOnTop: false
  };
}

export async function toggleWindowMaximizeNative(): Promise<WindowStateSnapshot> {
  const res = await tauriInvoke<WindowStateSnapshot>('toggle_window_maximize');
  if (res) return res;
  return toggleWindowFullscreenNative();
}

export async function toggleWindowFullscreenNative(): Promise<WindowStateSnapshot> {
  const res = await tauriInvoke<WindowStateSnapshot>('toggle_window_fullscreen');
  if (res) return res;
  if (typeof document !== 'undefined') {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return { isMaximized: false, isFullscreen: false, isAlwaysOnTop: false };
      } else {
        await document.documentElement.requestFullscreen();
        return { isMaximized: false, isFullscreen: true, isAlwaysOnTop: false };
      }
    } catch {
      // ignore if user gesture blocked
    }
  }
  return { isMaximized: false, isFullscreen: false, isAlwaysOnTop: false };
}

export async function setWindowFullscreenNative(fullscreen: boolean): Promise<WindowStateSnapshot> {
  const res = await tauriInvoke<WindowStateSnapshot>('set_window_fullscreen', { fullscreen });
  if (res) return res;
  if (typeof document !== 'undefined') {
    try {
      if (!fullscreen && document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (fullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // ignore
    }
  }
  return { isMaximized: false, isFullscreen: fullscreen, isAlwaysOnTop: false };
}

export async function setWindowMiniModeNative(mini: boolean): Promise<WindowStateSnapshot> {
  const res = await tauriInvoke<WindowStateSnapshot>('set_window_mini_mode', { mini });
  return res ?? { isMaximized: false, isFullscreen: false, isAlwaysOnTop: mini };
}

export async function setTaskbarFocusProgressNative(
  state: 'none' | 'normal' | 'paused' | 'error',
  completed = 0,
  total = 100
): Promise<void> {
  await tauriInvoke('set_taskbar_focus_progress', { state, completed, total });
}

export async function updateTrayTooltipNative(tooltip: string): Promise<void> {
  await tauriInvoke('update_tray_tooltip', { tooltip });
}

export async function getAutostartStatusNative(): Promise<AutostartStatus> {
  const res = await tauriInvoke<AutostartStatus>('get_autostart_status');
  return (
    res ?? {
      enabled: false,
      supported: false,
      executablePath: '',
      message: '请在 Windows 11 安装版内启用系统开机自启'
    }
  );
}

export async function setAutostartEnabledNative(
  enable: boolean
): Promise<{ ok: boolean; status?: AutostartStatus; error?: string }> {
  if (!isTauriRuntime()) {
    return { ok: false, error: '浏览器预览模式不支持修改 Windows 启动项，请在安装版内开启' };
  }
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const status = await invoke<AutostartStatus>('set_autostart_enabled', { enable });
    return { ok: true, status };
  } catch (err) {
    return { ok: false, error: typeof err === 'string' ? err : '设置开机自启失败' };
  }
}

export async function sendWindowsNotificationNative(title: string, body: string): Promise<void> {
  await tauriInvoke('send_windows_notification', { title, body });
}

export async function controlWindow(
  action: 'minimize' | 'toggleMaximize' | 'toggleFullscreen' | 'close'
): Promise<void> {
  if (action === 'toggleFullscreen') {
    await toggleWindowFullscreenNative();
    return;
  }
  if (action === 'toggleMaximize') {
    await toggleWindowMaximizeNative();
    return;
  }
  if (!isTauriRuntime()) return;
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const win = getCurrentWindow();
    if (action === 'minimize') await win.minimize();
    else if (action === 'close') await win.hide(); // tray resident behavior
  } catch {
    // ignore in browser preview
  }
}

// ── Phase 2: Win32 Focus Supervision & Hosts Guard ───────────────────────────────

export async function startFocusGuard(config: GuardConfigPayload): Promise<GuardSnapshot | null> {
  return tauriInvoke<GuardSnapshot>('start_focus_guard', { config });
}

export async function updateFocusGuardConfigNative(
  config: GuardConfigPayload
): Promise<GuardSnapshot | null> {
  return tauriInvoke<GuardSnapshot>('update_focus_guard_config', { config });
}

export async function allowOffenderAsStudyNative(
  processName?: string,
  windowTitle?: string
): Promise<GuardSnapshot | null> {
  return tauriInvoke<GuardSnapshot>('allow_offender_as_study', {
    processName,
    windowTitle
  });
}

export async function stopFocusGuard(): Promise<GuardSnapshot | null> {
  return tauriInvoke<GuardSnapshot>('stop_focus_guard');
}

export async function getGuardSnapshot(): Promise<GuardSnapshot | null> {
  return tauriInvoke<GuardSnapshot>('get_guard_snapshot');
}

export async function listRunningWindowAppsNative(): Promise<RunningWindowApp[]> {
  const res = await tauriInvoke<RunningWindowApp[]>('list_running_window_apps');
  if (res) return res;
  // Clean preview demo entries when running in plain browser without Tauri
  return [
    { processName: 'PotPlayerMini64.exe', windowTitle: '01_张宇高数基础30讲.mp4 - PotPlayer', pid: 1001 },
    { processName: 'msedge.exe', windowTitle: '西电 841 机械原理精讲 - Microsoft Edge', pid: 1002 },
    { processName: 'baidunetdisk.exe', windowTitle: '百度网盘 - 2028考研网课资料', pid: 1003 },
    { processName: 'Obsidian.exe', windowTitle: '考研错题与笔记 - Obsidian', pid: 1004 }
  ];
}

export async function resumeFromLockNative(): Promise<GuardSnapshot | null> {
  return tauriInvoke<GuardSnapshot>('resume_from_lock');
}

export async function unlockWithAbandonReasonNative(
  reason: string
): Promise<{ ok: boolean; snapshot?: GuardSnapshot; error?: string }> {
  if (!isTauriRuntime()) return { ok: true };
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const snapshot = await invoke<GuardSnapshot>('unlock_with_abandon_reason', { reason });
    return { ok: true, snapshot };
  } catch (err) {
    return { ok: false, error: typeof err === 'string' ? err : '冷静期未结束或理由不足 15 字' };
  }
}

export async function triggerGuardSimulationNative(
  stage: 'warning_15s' | 'locked_30s' | 'monitoring',
  offenderProcess?: string,
  offenderTitle?: string
): Promise<GuardSnapshot | null> {
  return tauriInvoke<GuardSnapshot>('trigger_guard_simulation', {
    stage,
    offenderProcess,
    offenderTitle
  });
}

export async function restoreHostsGuardNative(): Promise<{ active: boolean; message: string }> {
  const res = await tauriInvoke<{ active: boolean; message: string }>('restore_hosts_guard');
  return res ?? { active: false, message: '浏览器预览模式：无系统 hosts 修改' };
}

// ── Phase 2: Alt+A Screen Capture & Zero-Cost Web AI Bridge ──────────────────────

export async function captureScreenForSnip(): Promise<ScreenCapturePayload> {
  const native = await tauriInvoke<ScreenCapturePayload>('capture_screen_for_snip');
  if (native?.dataUrl) return native;
  return buildDevPreviewCaptureCanvas();
}

export async function copyImageToClipboardBridge(dataUrl: string): Promise<boolean> {
  const native = await tauriInvoke<boolean>('copy_image_to_clipboard', { dataUrl });
  if (native) return true;
  return copyPngDataUrlBrowserFallback(dataUrl);
}

export async function copyTextToClipboardBridge(text: string): Promise<boolean> {
  const native = await tauriInvoke<boolean>('copy_text_to_clipboard', { text });
  if (native) return true;
  return copyTextBrowserFallback(text);
}

export async function openWebAiUrlBridge(url: string): Promise<boolean> {
  const native = await tauriInvoke<boolean>('open_web_ai_url', { url });
  if (native) return true;
  if (typeof window !== 'undefined' && url.trim()) {
    window.open(url.trim(), '_blank', 'noopener,noreferrer');
    return true;
  }
  return false;
}

// ── Phase 2: Pre-OTA Safe Restart Teardown Hook ──────────────────────────────────

export async function prepareSafeOtaRestart(): Promise<SafeRestartReport> {
  const res = await tauriInvoke<SafeRestartReport>('prepare_safe_ota_restart');
  return (
    res ?? {
      hostsRestored: true,
      lockCleared: true,
      message: 'hosts 干净且专注锁已释放'
    }
  );
}

// ── Event Listeners ──────────────────────────────────────────────────────────────

async function listenTauriEvent<T>(event: string, callback: (payload: T) => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  try {
    const { listen } = await import('@tauri-apps/api/event');
    return await listen<T>(event, (ev) => callback(ev.payload));
  } catch {
    return () => {};
  }
}

export function listenSpotlightEvent(callback: () => void): Promise<() => void> {
  return listenTauriEvent('kyan:open-spotlight', () => callback());
}

export function listenSnipTriggerEvent(callback: () => void): Promise<() => void> {
  return listenTauriEvent('kyan:trigger-snip', () => callback());
}

export function listenPromptRelayEvent(callback: () => void): Promise<() => void> {
  return listenTauriEvent('kyan:relay-prompt', () => callback());
}

export function listenGuardStateEvent(callback: (snap: GuardSnapshot) => void): Promise<() => void> {
  return listenTauriEvent<GuardSnapshot>('guard://state', callback);
}

export function listenAltF4BlockedEvent(callback: () => void): Promise<() => void> {
  return listenTauriEvent('guard://alt-f4-blocked', () => callback());
}

export function listenWindowStateEvent(
  callback: (state: WindowStateSnapshot) => void
): Promise<() => void> {
  return listenTauriEvent<WindowStateSnapshot>('kyan:window-state', callback);
}

export function listenToggleMiniEvent(callback: () => void): Promise<() => void> {
  return listenTauriEvent('kyan:toggle-mini', () => callback());
}
