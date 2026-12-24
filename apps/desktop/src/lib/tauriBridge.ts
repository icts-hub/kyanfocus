/**
 * Safe Tauri v2 IPC Bridge with graceful fallback when running in standard browser preview.
 */

export interface SmtcStatus {
  available: boolean;
  isPlaying: boolean;
  title: string;
  artist: string;
  sourceApp: string;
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

export async function controlWindow(action: 'minimize' | 'toggleMaximize' | 'close'): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const win = getCurrentWindow();
    if (action === 'minimize') await win.minimize();
    else if (action === 'toggleMaximize') await win.toggleMaximize();
    else if (action === 'close') await win.hide(); // tray resident behavior
  } catch {
    // ignore in browser preview
  }
}

export async function listenSpotlightEvent(callback: () => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  try {
    const { listen } = await import('@tauri-apps/api/event');
    const unlisten = await listen('kyan:open-spotlight', () => callback());
    return unlisten;
  } catch {
    return () => {};
  }
}
