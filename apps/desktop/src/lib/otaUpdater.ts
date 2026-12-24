import { isTauriRuntime, prepareSafeOtaRestart } from './tauriBridge';

export const APP_CURRENT_VERSION = '0.1.0';
export const DEFAULT_LATEST_JSON_URL =
  'https://github.com/kyanfocus/kyanfocus/releases/latest/download/latest.json';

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

/**
 * Check for Windows OTA updates:
 * - Inside native Tauri v2 runtime: uses official `@tauri-apps/plugin-updater` (Ed25519 verified).
 * - If mirror prefix is configured or running in browser preview: fetches `latest.json` gracefully.
 */
export async function checkForOtaUpdate(mirrorPrefix?: string): Promise<OtaUpdateInfo> {
  if (isTauriRuntime() && !mirrorPrefix?.trim()) {
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = await check();
      if (update?.available) {
        return {
          available: true,
          currentVersion: update.currentVersion ?? APP_CURRENT_VERSION,
          latestVersion: update.version,
          notes: update.body || '包含专注监督、排程优化与体验细节修复。',
          pubDate: update.date ?? null,
          downloadUrl: null,
          sourceLabel: 'GitHub Releases (Tauri Ed25519 签名校验)'
        };
      }
      return {
        available: false,
        currentVersion: APP_CURRENT_VERSION,
        latestVersion: APP_CURRENT_VERSION,
        notes: '当前已是最新稳定版本。',
        pubDate: null,
        downloadUrl: null,
        sourceLabel: 'GitHub Releases (Tauri Ed25519 签名校验)'
      };
    } catch (err) {
      return {
        available: false,
        currentVersion: APP_CURRENT_VERSION,
        latestVersion: APP_CURRENT_VERSION,
        notes: '',
        pubDate: null,
        downloadUrl: null,
        sourceLabel: 'GitHub Releases',
        error: err instanceof Error ? err.message : '无法连接 GitHub Releases，可在设置中填写弱网镜像前缀'
      };
    }
  }

  // In plain browser preview without a CORS-enabled mirror, skip direct github.com fetch to avoid browser CORS noise
  if (!isTauriRuntime() && !mirrorPrefix?.trim()) {
    return {
      available: false,
      currentVersion: APP_CURRENT_VERSION,
      latestVersion: APP_CURRENT_VERSION,
      notes: 'Windows 桌面安装版内将通过 Rust 原生 Ed25519 通道直连 GitHub Releases；浏览器预览模式若配置镜像前缀亦可直接拉取 latest.json。',
      pubDate: null,
      downloadUrl: null,
      sourceLabel: 'GitHub Releases (Tauri 原生通道)'
    };
  }

  // Fallback / Mirror check against latest.json
  const targetUrl = applyMirrorPrefix(DEFAULT_LATEST_JSON_URL, mirrorPrefix);
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(targetUrl, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const manifest = (await res.json()) as {
      version?: string;
      notes?: string;
      pub_date?: string;
      platforms?: Record<string, { url?: string }>;
    };
    const latestVersion = manifest.version ?? APP_CURRENT_VERSION;
    const isNewer = compareSemver(latestVersion, APP_CURRENT_VERSION) > 0;
    const winUrl =
      manifest.platforms?.['windows-x86_64']?.url ??
      manifest.platforms?.['windows-x86_64-nsis']?.url ??
      null;

    return {
      available: isNewer,
      currentVersion: APP_CURRENT_VERSION,
      latestVersion,
      notes: manifest.notes || '版本更新包已发布。',
      pubDate: manifest.pub_date ?? null,
      downloadUrl: winUrl ? applyMirrorPrefix(winUrl, mirrorPrefix) : null,
      sourceLabel: mirrorPrefix?.trim() ? `镜像源 (${mirrorPrefix.trim()})` : 'GitHub Releases'
    };
  } catch {
    return {
      available: false,
      currentVersion: APP_CURRENT_VERSION,
      latestVersion: APP_CURRENT_VERSION,
      notes: '尚未发布首个 GitHub Release Tag（执行 npm run version:bump 并 push v*.*.* 后自动生成 latest.json）。',
      pubDate: null,
      downloadUrl: null,
      sourceLabel: mirrorPrefix?.trim() ? `镜像源 (${mirrorPrefix.trim()})` : 'GitHub Releases',
      error: null
    };
  }
}

/**
 * Download & install Windows OTA update with MANDATORY pre-restart hosts & lock teardown hook.
 */
export async function downloadAndInstallOtaWithSafeHook(
  onProgress: (percent: number, stageText: string) => void
): Promise<{ ok: boolean; message: string }> {
  // 1. Always run pre-OTA hosts & lock cleanup FIRST before touching installer/relaunch!
  onProgress(5, '正在执行更新前安全钩子（还原系统 hosts 并解除专注锁）…');
  const teardown = await prepareSafeOtaRestart();

  if (!isTauriRuntime()) {
    onProgress(100, `安全钩子已完成（${teardown.message}）；正式安装包请在 Windows 桌面端内一键更新`);
    return {
      ok: true,
      message: '浏览器预览模式已演练安全重启钩子；打包为 Windows 安装版后支持静默下载校验并覆盖重启。'
    };
  }

  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const { relaunch } = await import('@tauri-apps/plugin-process');
    const update = await check();
    if (!update?.available) {
      onProgress(100, '当前已是最新版本');
      return { ok: true, message: '当前已是最新版本' };
    }

    let downloaded = 0;
    let total = 0;
    await update.downloadAndInstall((event) => {
      if (event.event === 'Started') {
        total = event.data.contentLength ?? 0;
        onProgress(10, '已建立下载通道，正在拉取 Ed25519 签名安装包…');
      } else if (event.event === 'Progress') {
        downloaded += event.data.chunkLength;
        const pct = total > 0 ? Math.min(95, Math.round((downloaded / total) * 85) + 10) : 55;
        onProgress(pct, `正在下载更新包… ${pct}%`);
      } else if (event.event === 'Finished') {
        onProgress(98, '签名校验通过，即将重启进入新版…');
      }
    });

    // Double-ensure hosts clean right before relaunch()
    await prepareSafeOtaRestart();
    await relaunch();
    return { ok: true, message: '更新完成，正在重启' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? `OTA 安装失败：${err.message}` : 'OTA 更新过程中发生异常'
    };
  }
}
