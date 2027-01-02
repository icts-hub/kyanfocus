import type { RemotePlanProfileRow } from './supabase';

export interface GitHubSyncConfig {
  repo: string; // e.g. "icts-hub/kyanfocus-data"
  token: string; // Fine-grained PAT scoped ONLY to Contents: Read & Write on sync repo
  branch: string; // default "main"
}

export type GitHubSyncSnapshot = Omit<RemotePlanProfileRow, 'user_id'> & {
  user_id?: string;
  thoughts_snapshot?: Array<Record<string, unknown>>;
  energy_logs_snapshot?: Array<Record<string, unknown>>;
  feynman_notes_snapshot?: Array<Record<string, unknown>>;
  mock_exam_logs_snapshot?: Array<Record<string, unknown>>;
  context_vocab_snapshot?: Array<Record<string, unknown>>;
  custom_passages_snapshot?: Array<Record<string, unknown>>;
  completed_passage_dates?: Record<string, string>;
  sessions_snapshot?: Array<Record<string, unknown>>;
};

export interface GitHubFocusLockPayload {
  active: boolean;
  origin: 'desktop_win' | 'android';
  sessionId: string | null;
  subject: string;
  taskTitle: string;
  plannedMinutes: number;
  startedAt: string;
  endsAt: string | null;
  updatedAt: string;
}

/**
 * Lightweight (~250 B) cross-device wake signal written after every state push or focus toggle.
 * The opposite device watches this single file with `If-None-Match` (ETag / 304 = 0 quota cost)
 * and automatically pulls `sync-state.json` the moment `stateSha` changes — zero manual clicks!
 */
export interface GitHubSyncPulse {
  rev: number;
  stateSha: string | null;
  updatedBy: 'desktop_win' | 'android';
  updatedAt: string;
  focusLock: GitHubFocusLockPayload | null;
}

export const OFFICIAL_STATIC_PLANS = [
  {
    id: 'xidian-841-2028',
    label: '西电机电 841',
    url: 'https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/xidian-841-2028.json'
  },
  {
    id: 'cs-408-2028',
    label: '计算机 408',
    url: 'https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/cs-408-2028.json'
  },
  {
    id: 'ee-signal-2028',
    label: '信号与系统',
    url: 'https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/ee-signal-2028.json'
  },
  {
    id: 'eng-master-math2-2028',
    label: '工科专硕',
    url: 'https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/eng-master-math2-2028.json'
  }
] as const;

const STATE_FILE_PATH = 'sync-state.json';
const PULSE_FILE_PATH = 'sync-pulse.json';
const LOCK_FILE_PATH = 'focus-lock.json';

interface CachedFileMeta {
  sha?: string;
  etag?: string;
}

const fileMetaCache = new Map<string, CachedFileMeta>();
let lastKnownStateSha: string | null = null;
let lastKnownFocusLock: GitHubFocusLockPayload | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
}

export function getLastKnownStateSha(): string | null {
  return lastKnownStateSha;
}

export function setLastKnownStateSha(sha: string | null): void {
  lastKnownStateSha = sha;
}

function cacheKey(cfg: GitHubSyncConfig, path: string): string {
  return `${cfg.repo.trim().toLowerCase()}|${(cfg.branch || 'main').trim()}|${path}`;
}

export function isGitHubSyncConfigured(cfg: GitHubSyncConfig | null | undefined): boolean {
  if (!cfg) return false;
  const repo = cfg.repo.trim();
  return repo.includes('/') && repo.split('/').every((s) => s.trim().length > 0) && cfg.token.trim().length >= 8;
}

function normalizeRepoPath(repo: string): string {
  return repo
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function fromBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function buildHeaders(token: string, extra: Record<string, string> = {}): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
    ...extra
  };
}

export async function testGitHubSyncConnection(
  cfg: GitHubSyncConfig
): Promise<{ ok: boolean; message: string; defaultBranch?: string }> {
  if (!isGitHubSyncConfigured(cfg)) {
    return { ok: false, message: '请填写完整的私有仓库（如 owner/kyanfocus-data）与 Fine-grained PAT' };
  }
  const repo = normalizeRepoPath(cfg.repo);
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: buildHeaders(cfg.token)
    });
    if (res.status === 401) {
      return { ok: false, message: 'Token 无效或已过期，请检查 Fine-grained PAT' };
    }
    if (res.status === 404) {
      return { ok: false, message: `未找到仓库 ${repo}，或该 Token 未勾选访问此私有仓库` };
    }
    if (!res.ok) {
      return { ok: false, message: `GitHub API 返回 HTTP ${res.status}` };
    }
    const data = (await res.json()) as {
      private?: boolean;
      default_branch?: string;
      permissions?: { push?: boolean };
    };
    if (data.permissions && data.permissions.push === false) {
      return { ok: false, message: '该 Token 缺少 Contents: Read and write 写入权限' };
    }
    const privacy = data.private ? '私有仓库' : '公开仓库（建议设为私有以保护个人学习数据）';
    return {
      ok: true,
      defaultBranch: data.default_branch || cfg.branch || 'main',
      message: `GitHub 全自动同步通道已连通（${repo} · ${privacy} · 无需手动点同步）`
    };
  } catch (err) {
    return {
      ok: false,
      message: `无法连接 GitHub API：${err instanceof Error ? err.message : '请检查网络'}`
    };
  }
}

async function fetchRemoteFileSha(cfg: GitHubSyncConfig, path: string): Promise<string | undefined> {
  const repo = normalizeRepoPath(cfg.repo);
  const branch = (cfg.branch || 'main').trim();
  const res = await fetch(
    `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`,
    { headers: buildHeaders(cfg.token) }
  );
  if (res.status === 404) return undefined;
  if (!res.ok) return undefined;
  const data = (await res.json()) as { sha?: string };
  const key = cacheKey(cfg, path);
  const prev = fileMetaCache.get(key) ?? {};
  fileMetaCache.set(key, { ...prev, sha: data.sha });
  return data.sha;
}

async function putGitHubJsonFile(
  cfg: GitHubSyncConfig,
  path: string,
  payload: unknown,
  message: string
): Promise<{ ok: boolean; sha?: string; error?: string }> {
  if (!isGitHubSyncConfigured(cfg)) return { ok: false, error: '未配置 GitHub 同步' };

  const repo = normalizeRepoPath(cfg.repo);
  const branch = (cfg.branch || 'main').trim();
  const key = cacheKey(cfg, path);
  const contentB64 = toBase64Utf8(JSON.stringify(payload, null, 2));

  const attempt = async (sha?: string) => {
    const body: Record<string, string> = {
      message,
      content: contentB64,
      branch
    };
    if (sha) body.sha = sha;
    return fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
      method: 'PUT',
      headers: buildHeaders(cfg.token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(body)
    });
  };

  try {
    let sha = fileMetaCache.get(key)?.sha;
    if (!sha) {
      sha = await fetchRemoteFileSha(cfg, path);
    }

    let res = await attempt(sha);
    if (res.status === 409 || res.status === 422) {
      // Optimistic locking retry: fetch latest sha once and re-PUT cleanly
      const freshSha = await fetchRemoteFileSha(cfg, path);
      res = await attempt(freshSha);
    }

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { ok: false, error: `GitHub 写入失败 HTTP ${res.status} ${txt.slice(0, 120)}` };
    }

    const json = (await res.json()) as { content?: { sha?: string } };
    const nextSha = json.content?.sha;
    const prev = fileMetaCache.get(key) ?? {};
    fileMetaCache.set(key, { ...prev, sha: nextSha });
    return { ok: true, sha: nextSha };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : '网络请求失败' };
  }
}

/**
 * Push full `sync-state.json` AND immediately emit a tiny `sync-pulse.json` wake signal
 * so the Android device automatically detects the new `stateSha` and syncs without user action.
 */
export async function pushGitHubSyncState(
  cfg: GitHubSyncConfig,
  snapshot: GitHubSyncSnapshot
): Promise<{ synced: boolean; updatedAt?: string; stateSha?: string; error?: string }> {
  return enqueueWrite(async () => {
    const nowIso = snapshot.updated_at || new Date().toISOString();
    const stamped: GitHubSyncSnapshot = {
      ...snapshot,
      updated_at: nowIso
    };
    const res = await putGitHubJsonFile(
      cfg,
      STATE_FILE_PATH,
      stamped,
      `sync(desktop): update ${stamped.plan_id} (${nowIso.slice(0, 19)})`
    );
    if (!res.ok) return { synced: false, error: res.error };

    if (res.sha) {
      lastKnownStateSha = res.sha;
    }

    // Emit wake signal for Android peer (ETag/304 poller catches this within 1-4s!)
    const pulse: GitHubSyncPulse = {
      rev: Date.now(),
      stateSha: res.sha ?? lastKnownStateSha,
      updatedBy: 'desktop_win',
      updatedAt: nowIso,
      focusLock: lastKnownFocusLock
    };
    await putGitHubJsonFile(
      cfg,
      PULSE_FILE_PATH,
      pulse,
      `pulse(desktop): notify peer rev ${pulse.rev}`
    );

    return { synced: true, updatedAt: nowIso, stateSha: res.sha };
  });
}

export async function pullGitHubSyncStateIfModified(
  cfg: GitHubSyncConfig,
  force = false
): Promise<{
  ok: boolean;
  notModified?: boolean;
  missing?: boolean;
  sha?: string;
  snapshot?: GitHubSyncSnapshot;
  error?: string;
}> {
  if (!isGitHubSyncConfigured(cfg)) return { ok: false, error: '未配置 GitHub 同步' };

  const repo = normalizeRepoPath(cfg.repo);
  const branch = (cfg.branch || 'main').trim();
  const key = cacheKey(cfg, STATE_FILE_PATH);
  const cached = fileMetaCache.get(key);

  const extraHeaders: Record<string, string> = {};
  if (!force && cached?.etag) {
    extraHeaders['If-None-Match'] = cached.etag;
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/contents/${STATE_FILE_PATH}?ref=${encodeURIComponent(branch)}`,
      { headers: buildHeaders(cfg.token, extraHeaders) }
    );

    if (res.status === 304) {
      return { ok: true, notModified: true };
    }
    if (res.status === 404) {
      return { ok: true, missing: true };
    }
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }

    const etag = res.headers.get('etag') || undefined;
    const data = (await res.json()) as { sha?: string; content?: string };
    fileMetaCache.set(key, { sha: data.sha, etag });
    if (data.sha) lastKnownStateSha = data.sha;

    if (!data.content) return { ok: true, missing: true };
    const decoded = fromBase64Utf8(data.content);
    const snapshot = JSON.parse(decoded) as GitHubSyncSnapshot;
    return { ok: true, sha: data.sha, snapshot };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : '拉取失败' };
  }
}

/**
 * Lightweight 0-quota ETag/304 listener for `sync-pulse.json`.
 * Returns `notModified: true` when idle (0 bytes, 0 API rate-limit consumption).
 */
export async function pollGitHubSyncPulse(
  cfg: GitHubSyncConfig,
  force = false
): Promise<{
  ok: boolean;
  notModified?: boolean;
  missing?: boolean;
  retryAfterMs?: number;
  pulse?: GitHubSyncPulse;
  error?: string;
}> {
  if (!isGitHubSyncConfigured(cfg)) return { ok: false, error: '未配置 GitHub 同步' };

  const repo = normalizeRepoPath(cfg.repo);
  const branch = (cfg.branch || 'main').trim();
  const key = cacheKey(cfg, PULSE_FILE_PATH);
  const cached = fileMetaCache.get(key);

  const extraHeaders: Record<string, string> = {};
  if (!force && cached?.etag) {
    extraHeaders['If-None-Match'] = cached.etag;
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/contents/${PULSE_FILE_PATH}?ref=${encodeURIComponent(branch)}`,
      { headers: buildHeaders(cfg.token, extraHeaders) }
    );

    if (res.status === 304) {
      return { ok: true, notModified: true };
    }
    if (res.status === 404) {
      return { ok: true, missing: true };
    }
    if (res.status === 403 || res.status === 429) {
      const retrySec = Number(res.headers.get('retry-after') || '30');
      return { ok: false, retryAfterMs: Math.max(15_000, retrySec * 1000), error: `HTTP ${res.status}` };
    }
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }

    const etag = res.headers.get('etag') || undefined;
    const data = (await res.json()) as { sha?: string; content?: string };
    fileMetaCache.set(key, { sha: data.sha, etag });

    if (!data.content) return { ok: true, missing: true };
    const decoded = fromBase64Utf8(data.content);
    const pulse = JSON.parse(decoded) as GitHubSyncPulse;
    return { ok: true, pulse };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : '脉冲探测失败' };
  }
}

export async function pushGitHubFocusLock(
  cfg: GitHubSyncConfig,
  lock: GitHubFocusLockPayload
): Promise<{ synced: boolean; error?: string }> {
  if (!isGitHubSyncConfigured(cfg)) return { synced: false };
  return enqueueWrite(async () => {
    lastKnownFocusLock = lock;
    const pulse: GitHubSyncPulse = {
      rev: Date.now(),
      stateSha: lastKnownStateSha,
      updatedBy: 'desktop_win',
      updatedAt: lock.updatedAt || new Date().toISOString(),
      focusLock: lock
    };
    // Write unified sync-pulse.json first (4s fast path) + focus-lock.json (backward compatibility)
    const pulseRes = await putGitHubJsonFile(
      cfg,
      PULSE_FILE_PATH,
      pulse,
      lock.active ? `focus(desktop): start ${lock.subject}` : `focus(desktop): stop ${lock.subject}`
    );
    await putGitHubJsonFile(
      cfg,
      LOCK_FILE_PATH,
      lock,
      lock.active ? `focus-lock(desktop): start ${lock.subject}` : `focus-lock(desktop): stop ${lock.subject}`
    );
    return { synced: pulseRes.ok, error: pulseRes.error };
  });
}

export async function fetchStaticPlanFromUrl(
  rawUrl: string,
  mirrorPrefix = ''
): Promise<{ ok: boolean; text?: string; resolvedUrl?: string; error?: string }> {
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return { ok: false, error: '请输入合法的 https:// 静态计划托管地址（支持 GitHub Pages / Raw JSON）' };
  }

  const prefix = mirrorPrefix.trim();
  let targetUrl = trimmed;
  if (
    prefix &&
    (trimmed.startsWith('https://raw.githubusercontent.com/') ||
      trimmed.startsWith('https://github.com/'))
  ) {
    const cleanPrefix = prefix.endsWith('/') ? prefix : `${prefix}/`;
    targetUrl = `${cleanPrefix}${trimmed}`;
  }

  try {
    const res = await fetch(targetUrl, {
      headers: { Accept: 'application/json, text/plain, text/markdown, text/csv, */*' }
    });
    if (!res.ok) {
      return { ok: false, error: `静态计划拉取失败（HTTP ${res.status}）` };
    }
    const text = await res.text();
    if (!text.trim()) {
      return { ok: false, error: '目标 URL 返回内容为空' };
    }
    return { ok: true, text, resolvedUrl: targetUrl };
  } catch (err) {
    return {
      ok: false,
      error: `无法访问该 URL：${err instanceof Error ? err.message : '请检查网络或镜像前缀'}`
    };
  }
}
