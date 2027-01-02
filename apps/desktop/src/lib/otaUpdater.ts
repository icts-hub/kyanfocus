import {
  downloadAndLaunchInstallerNative,
  fetchOtaManifestNative,
  getSystemProxyUrlNative,
  isTauriRuntime,
  prepareSafeOtaRestart
} from './tauriBridge';

export const APP_CURRENT_VERSION = '2.0.2';
export const DEFAULT_LATEST_JSON_URL =
  'https://github.com/icts-hub/kyanfocus/releases/latest/download/latest.json';

export interface OtaUpdateInfo {
  available: boolean;
  currentVersion: string;
  latestVersion: string;
  notes: string;
  pubDate: string | null;
  downloadUrl: string | null;
  sourceLabel: string;
  error?: string | null;
}

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => Number(n) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => Number(n) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function applyMirrorPrefix(url: string, mirrorPrefix?: string): string {
  const cleanMirror = (mirrorPrefix ?? '').trim();
  if (!cleanMirror) return url;
  const normalized = cleanMirror.endsWith('/') ? cleanMirror : `${cleanMirror}/`;
  return `${normalized}${url}`;
}

function parseManifestJson(
  rawJson: string,
  sourceLabel: string
): OtaUpdateInfo {
  const manifest = JSON.parse(rawJson) as {
    version?: string;
    notes?: string;
    pub_date?: string;
    platforms?: Record<string, { url?: string }>;
  };
  const latestVersion = (manifest.version ?? APP_CURRENT_VERSION).replace(/^v/i, '');
  const isNewer = compareSemver(latestVersion, APP_CURRENT_VERSION) > 0;
  // Prefer NSIS setup.exe on Windows, fall back to windows-x86_64
  const rawWinUrl =
    manifest.platforms?.['windows-x86_64-nsis']?.url ??
    manifest.platforms?.['windows-x86_64']?.url ??
    null;

  return {
    available: isNewer,
    currentVersion: APP_CURRENT_VERSION,
    latestVersion,
    notes: manifest.notes || '版本更新包已发布。',
    pubDate: manifest.pub_date ?? null,
    downloadUrl: rawWinUrl,
    sourceLabel,
    error: null
  };
}

/**
 * Check for Windows OTA updates:
 * 1. Inside native Tauri v2: reads active Windows system proxy (e.g. 127.0.0.1:7890) and tries
 *    official `@tauri-apps/plugin-updater` (Ed25519 verified).
 * 2. If user set a mirror OR direct/proxy check fails: cascades via Rust CORS-free native fetcher
 *    (custom mirror -> Windows system proxy -> direct -> wget.la -> gh-proxy.org -> ghproxy.net).
 * 3. Never swallows network failures as "up to date".
 */
export async function checkForOtaUpdate(mirrorPrefix?: string): Promise<OtaUpdateInfo> {
  const cleanMirror = (mirrorPrefix ?? '').trim();

  if (isTauriRuntime()) {
    const sysProxy = await getSystemProxyUrlNative();

    // Path 1: Official Ed25519 Tauri updater with Windows system proxy automatically honored
    if (!cleanMirror) {
      try {
        const { check } = await import('@tauri-apps/plugin-updater');
        const update = await check({
          proxy: sysProxy ?? undefined,
          timeout: 12_000
        });
        if (update) {
          const rawJson = (update.rawJson ?? {}) as {
            platforms?: Record<string, { url?: string }>;
          };
          const fallbackUrl =
            rawJson.platforms?.['windows-x86_64-nsis']?.url ??
            rawJson.platforms?.['windows-x86_64']?.url ??
            null;
          return {
            available: true,
            currentVersion: update.currentVersion ?? APP_CURRENT_VERSION,
            latestVersion: update.version.replace(/^v/i, ''),
            notes: update.body || '新版本已发布。',
            pubDate: update.date ?? null,
            downloadUrl: fallbackUrl,
            sourceLabel: sysProxy ? `Tauri Ed25519 · 系统代理` : 'Tauri Ed25519 · GitHub Releases',
            error: null
          };
        }
        return {
          available: false,
          currentVersion: APP_CURRENT_VERSION,
          latestVersion: APP_CURRENT_VERSION,
          notes: '',
          pubDate: null,
          downloadUrl: null,
          sourceLabel: sysProxy ? `Tauri Ed25519 · 系统代理` : 'Tauri Ed25519 · GitHub Releases',
          error: null
        };
      } catch {
        // Fall through to Rust CORS-free proxy/mirror cascade below!
      }
    }

    // Path 2: Rust CORS-free native curl cascade (handles mirrors & China networks with zero CORS issues)
    const nativeRes = await fetchOtaManifestNative(cleanMirror || undefined);
    if (nativeRes.ok) {
      try {
        return parseManifestJson(nativeRes.data.bodyJson, nativeRes.data.sourceLabel);
      } catch (err) {
        return {
          available: false,
          currentVersion: APP_CURRENT_VERSION,
          latestVersion: APP_CURRENT_VERSION,
          notes: '',
          pubDate: null,
          downloadUrl: null,
          sourceLabel: nativeRes.data.sourceLabel,
          error: err instanceof Error ? `清单解析失败：${err.message}` : '清单解析失败'
        };
      }
    }

    return {
      available: false,
      currentVersion: APP_CURRENT_VERSION,
      latestVersion: APP_CURRENT_VERSION,
      notes: '',
      pubDate: null,
      downloadUrl: null,
      sourceLabel: cleanMirror || 'GitHub Releases',
      error: nativeRes.error
    };
  }

  // Plain browser preview fallback
  if (!cleanMirror) {
    return {
      available: false,
      currentVersion: APP_CURRENT_VERSION,
      latestVersion: APP_CURRENT_VERSION,
      notes: '',
      pubDate: null,
      downloadUrl: null,
      sourceLabel: 'GitHub Releases',
      error: null
    };
  }

  const targetUrl = applyMirrorPrefix(DEFAULT_LATEST_JSON_URL, cleanMirror);
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    const res = await fetch(targetUrl, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return parseManifestJson(await res.text(), `镜像源 (${cleanMirror})`);
  } catch (err) {
    return {
      available: false,
      currentVersion: APP_CURRENT_VERSION,
      latestVersion: APP_CURRENT_VERSION,
      notes: '',
      pubDate: null,
      downloadUrl: null,
      sourceLabel: `镜像源 (${cleanMirror})`,
      error: err instanceof Error ? err.message : '网络请求失败'
    };
  }
}

/**
 * Download & install Windows OTA update with MANDATORY pre-restart hosts & lock teardown hook.
 * Uses official Ed25519 Tauri updater (with system proxy) first, and seamlessly falls back
 * to Rust native mirror/proxy NSIS setup download if direct GitHub is blocked.
 */
export async function downloadAndInstallOtaWithSafeHook(
  onProgress: (percent: number, stageText: string) => void,
  fallbackInstallerUrl?: string | null,
  mirrorPrefix?: string
): Promise<{ ok: boolean; message: string }> {
  onProgress(5, '执行更新前安全清理（还原 hosts / 释放专注锁）…');
  await prepareSafeOtaRestart();

  if (!isTauriRuntime()) {
    onProgress(100, '浏览器预览不支持自动安装');
    return { ok: false, message: '请在 Windows 客户端内执行更新' };
  }

  const cleanMirror = (mirrorPrefix ?? '').trim();
  const sysProxy = await getSystemProxyUrlNative();

  if (!cleanMirror) {
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const { relaunch } = await import('@tauri-apps/plugin-process');
      const update = await check({
        proxy: sysProxy ?? undefined,
        timeout: 15_000
      });
      if (update) {
        let downloaded = 0;
        let total = 0;
        await update.downloadAndInstall(
          (event) => {
            if (event.event === 'Started') {
              total = event.data.contentLength ?? 0;
              onProgress(12, '正在下载签名安装包…');
            } else if (event.event === 'Progress') {
              downloaded += event.data.chunkLength;
              const pct = total > 0 ? Math.min(95, Math.round((downloaded / total) * 83) + 12) : 55;
              onProgress(pct, `下载中 ${pct}%`);
            } else if (event.event === 'Finished') {
              onProgress(98, '校验通过，即将重启…');
            }
          },
          { timeout: 120_000 }
        );
        await prepareSafeOtaRestart();
        await relaunch();
        return { ok: true, message: '更新完成，正在重启' };
      }
    } catch {
      // Fall through to Rust mirror/proxy NSIS downloader below
    }
  }

  if (fallbackInstallerUrl) {
    onProgress(28, '切换高速镜像通道下载安装程序…');
    const res = await downloadAndLaunchInstallerNative(fallbackInstallerUrl, cleanMirror || undefined);
    if (res.ok) {
      onProgress(100, res.message);
      return res;
    }
    return { ok: false, message: res.message };
  }

  return { ok: false, message: '未能建立下载通道，请检查网络或稍后重试' };
}
