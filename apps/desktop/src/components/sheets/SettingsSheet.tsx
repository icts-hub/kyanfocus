import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Shield,
  Scissors,
  Download,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Monitor,
  Bell,
  RefreshCw,
  Plus,
  X,
  FolderOpen,
  Check
} from 'lucide-react';
import { useKyanStore, type ThemeMode } from '../../store/useKyanStore';
import { isGitHubSyncConfigured, testGitHubSyncConnection } from '../../lib/githubSync';
import { testSupabaseConnection } from '../../lib/supabase';
import {
  getAutostartStatusNative,
  listRunningWindowAppsNative,
  pickLocalResourceNative,
  restoreHostsGuardNative,
  sendWindowsNotificationNative,
  setAutostartEnabledNative,
  toggleIslandVisibleNative,
  toggleWindowFullscreenNative,
  type RunningWindowApp
} from '../../lib/tauriBridge';
import { WEB_AI_TARGETS } from '../../lib/aiPrompts';
import { APP_CURRENT_VERSION } from '../../lib/otaUpdater';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

type SettingsTab = 'general' | 'supervision' | 'ai_ota';

export function SettingsSheet() {
  const {
    activeSheet,
    closeSheet,
    openSheet,
    themeMode,
    setThemeMode,
    githubSyncConfig,
    updateGitHubSyncConfig,
    supabaseConfig,
    updateSupabaseConfig,
    webAiUrl,
    updateWebAiUrl,
    otaMirrorPrefix,
    updateOtaMirrorPrefix,
    guardConfig,
    updateGuardConfig,
    violations,
    simulateGuardEscalation,
    openSnipCapture,
    clipboardWatchEnabled,
    setClipboardWatchEnabled,
    autoDrillMinutes,
    setAutoDrillMinutes,
    minimizeMainOnLaunch,
    setMinimizeMainOnLaunch,
    exportFullLocalBackupJson,
    importFullLocalBackupJson,
    showToast
  } = useKyanStore();

  const [tab, setTab] = useState<SettingsTab>('general');
  const [ghRepo, setGhRepo] = useState(githubSyncConfig.repo || 'icts-hub/kyanfocus-data');
  const [ghToken, setGhToken] = useState(githubSyncConfig.token);
  const [ghBranch, setGhBranch] = useState(githubSyncConfig.branch || 'main');
  const [showSupabaseOptional, setShowSupabaseOptional] = useState(Boolean(supabaseConfig.url));
  const [url, setUrl] = useState(supabaseConfig.url);
  const [anonKey, setAnonKey] = useState(supabaseConfig.anonKey);
  const [userId, setUserId] = useState(supabaseConfig.userId ?? '');
  const [aiUrl, setAiUrl] = useState(webAiUrl);
  const [mirror, setMirror] = useState(otaMirrorPrefix);
  const [domainsText, setDomainsText] = useState(guardConfig.blockedDomains.join(', '));
  const [studyKeywordsText, setStudyKeywordsText] = useState((guardConfig.studyKeywords ?? []).join(', '));
  const [keywordsText, setKeywordsText] = useState(guardConfig.distractionKeywords.join(', '));
  const [runningApps, setRunningApps] = useState<RunningWindowApp[]>([]);
  const [scanningApps, setScanningApps] = useState(false);
  const [customProcInput, setCustomProcInput] = useState('');
  const [whitelistFilter, setWhitelistFilter] = useState('');
  const [testing, setTesting] = useState(false);
  const [autostartEnabled, setAutostartEnabled] = useState(false);

  const scanRunningApps = async () => {
    setScanningApps(true);
    const list = await listRunningWindowAppsNative();
    setRunningApps(list);
    setScanningApps(false);
  };

  // Keep form synced whenever Settings opens (prevents stale state after KYANPAIR2 pairing!)
  useEffect(() => {
    if (activeSheet !== 'settings') return;
    setGhRepo(githubSyncConfig.repo || 'icts-hub/kyanfocus-data');
    setGhToken(githubSyncConfig.token);
    setGhBranch(githubSyncConfig.branch || 'main');
    setUrl(supabaseConfig.url);
    setAnonKey(supabaseConfig.anonKey);
    setUserId(supabaseConfig.userId ?? '');
    setAiUrl(webAiUrl);
    setMirror(otaMirrorPrefix);
    setDomainsText(guardConfig.blockedDomains.join(', '));
    setStudyKeywordsText((guardConfig.studyKeywords ?? []).join(', '));
    setKeywordsText(guardConfig.distractionKeywords.join(', '));
    void getAutostartStatusNative().then((st) => {
      setAutostartEnabled(st.enabled);
    });
    void scanRunningApps();
  }, [activeSheet, githubSyncConfig, supabaseConfig, webAiUrl, otaMirrorPrefix, guardConfig]);

  const isWhitelisted = (procName: string) =>
    guardConfig.whitelistProcesses.some((w) => w.toLowerCase() === procName.toLowerCase());

  const toggleWhitelistProcess = (procName: string) => {
    const clean = procName.trim();
    if (!clean) return;
    const exists = isWhitelisted(clean);
    const nextList = exists
      ? guardConfig.whitelistProcesses.filter((w) => w.toLowerCase() !== clean.toLowerCase())
      : [...guardConfig.whitelistProcesses, clean];
    updateGuardConfig({ whitelistProcesses: nextList });
  };

  const handleAddCustomProcess = () => {
    const raw = customProcInput.trim();
    if (!raw) return;
    const normalized = raw.includes('.') ? raw : `${raw}.exe`;
    if (!isWhitelisted(normalized)) {
      updateGuardConfig({ whitelistProcesses: [...guardConfig.whitelistProcesses, normalized] });
    }
    setCustomProcInput('');
    showToast(`已将 ${normalized} 加入学习白名单`);
  };

  const handlePickExeNative = async () => {
    const picked = await pickLocalResourceNative('exe');
    if (!picked) return;
    const parts = picked.split(/[\\/]/).filter(Boolean);
    const exeName = (parts[parts.length - 1] || '').trim();
    if (exeName && !isWhitelisted(exeName)) {
      updateGuardConfig({ whitelistProcesses: [...guardConfig.whitelistProcesses, exeName] });
      showToast(`已放行 ${exeName}`);
    }
  };

  const handleToggleAutostart = async (nextVal: boolean) => {
    const res = await setAutostartEnabledNative(nextVal);
    if (res.ok && res.status) {
      setAutostartEnabled(res.status.enabled);
      showToast(res.status.enabled ? '已开启开机自启' : '已关闭开机自启');
    } else {
      showToast(res.error ?? '设置失败');
    }
  };

  const parseCsv = (raw: string) =>
    raw
      .split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSave = async () => {
    const nextGh = {
      repo: ghRepo.trim() || 'icts-hub/kyanfocus-data',
      token: ghToken.trim(),
      branch: ghBranch.trim() || 'main'
    };
    updateGitHubSyncConfig(nextGh);
    updateSupabaseConfig({ url, anonKey, userId });
    updateWebAiUrl(aiUrl);
    updateOtaMirrorPrefix(mirror);
    updateGuardConfig({
      blockedDomains: parseCsv(domainsText),
      studyKeywords: parseCsv(studyKeywordsText),
      distractionKeywords: parseCsv(keywordsText)
    });

    if (tab === 'general' && isGitHubSyncConfigured(nextGh)) {
      setTesting(true);
      const res = await testGitHubSyncConnection(nextGh);
      setTesting(false);
      showToast(res.message);
      if (res.ok) {
        if (res.defaultBranch && res.defaultBranch !== nextGh.branch) {
          updateGitHubSyncConfig({ ...nextGh, branch: res.defaultBranch });
        }
        void useKyanStore.getState().pullCloudPlanSnapshot(true);
      }
    } else if (tab === 'general' && url.trim() && anonKey.trim()) {
      setTesting(true);
      const res = await testSupabaseConnection({ url, anonKey, userId });
      setTesting(false);
      showToast(res.message);
      if (res.ok && userId.trim()) {
        void useKyanStore.getState().pullCloudPlanSnapshot(true);
      }
    } else {
      showToast('全部偏好、高权限监督规则与桥接配置已保存');
    }
    closeSheet();
  };

  return (
    <BottomSheet
      open={activeSheet === 'settings'}
      title="设置"
      onClose={closeSheet}
    >
      <div className="flex flex-col gap-4">
        {/* Segmented Control */}
        <div
          className="grid grid-cols-3 rounded-full p-[3px]"
          style={{ background: 'var(--kf-fill-control)' }}
        >
          {(
            [
              ['general', '外观与同步'],
              ['supervision', '高权限监督'],
              ['ai_ota', 'AI 桥接与 OTA']
            ] as Array<[SettingsTab, string]>
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className="rounded-full py-1.5 text-[12px] transition-colors"
              style={
                tab === k
                  ? {
                      background: 'var(--kf-bg-elevated)',
                      color: 'var(--kf-text-primary)',
                      fontWeight: 500,
                      boxShadow: 'var(--kf-shadow-segmented)'
                    }
                  : { color: 'var(--kf-text-secondary)' }
              }
            >
              {lbl}
            </button>
          ))}
        </div>

        {tab === 'general' && (
          <>
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                外观
              </span>
              <div
                className="grid grid-cols-3 rounded-[10px] p-0.5"
                style={{ background: 'var(--kf-fill-control)' }}
              >
                {(
                  [
                    ['light', '浅色'],
                    ['dark', '深色 OLED'],
                    ['system', '跟随 Win11']
                  ] as Array<[ThemeMode, string]>
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setThemeMode(m)}
                    className="rounded-[8px] py-1.5 text-[12px]"
                    style={{
                      background: themeMode === m ? 'var(--kf-bg-card)' : 'transparent',
                      color: themeMode === m ? 'var(--kf-text-primary)' : 'var(--kf-text-secondary)',
                      fontWeight: themeMode === m ? 500 : 400
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Windows 11 Native Integration */}
            <div className="kf-surface-card flex flex-col gap-2.5 p-3.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  <Monitor className="h-3.5 w-3.5" style={{ color: 'var(--kf-accent-blue)' }} />
                  <span>开机自启</span>
                </span>
                <input
                  type="checkbox"
                  checked={autostartEnabled}
                  onChange={(e) => void handleToggleAutostart(e.target.checked)}
                  className="h-4 w-4 accent-[#007AFF]"
                />
              </div>
              <div className="kf-hairline w-full" />
              <div className="flex items-center justify-between text-[12px]">
                <span style={{ color: 'var(--kf-text-primary)' }}>监听系统截图 (Win+Shift+S / Snipaste)</span>
                <input
                  type="checkbox"
                  checked={clipboardWatchEnabled}
                  onChange={(e) => setClipboardWatchEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#007AFF]"
                />
              </div>
              <div className="kf-hairline w-full" />
              <div className="flex items-center justify-between text-[12px]">
                <span style={{ color: 'var(--kf-text-primary)' }}>启动资料后收起主窗口</span>
                <input
                  type="checkbox"
                  checked={minimizeMainOnLaunch}
                  onChange={(e) => setMinimizeMainOnLaunch(e.target.checked)}
                  className="h-4 w-4 accent-[#007AFF]"
                />
              </div>
              <div className="kf-hairline w-full" />
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span style={{ color: 'var(--kf-text-primary)' }}>灵动岛定时抽背</span>
                <div
                  className="grid grid-cols-4 rounded-[8px] p-0.5"
                  style={{ background: 'var(--kf-fill-control)' }}
                >
                  {(
                    [
                      [0, '关'],
                      [30, '30m'],
                      [45, '45m'],
                      [60, '60m']
                    ] as const
                  ).map(([mins, lbl]) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setAutoDrillMinutes(mins)}
                      className="rounded-[6px] px-2 py-0.5 text-[11px]"
                      style={
                        autoDrillMinutes === mins
                          ? { background: 'var(--kf-bg-card)', color: 'var(--kf-text-primary)', fontWeight: 500 }
                          : { color: 'var(--kf-text-secondary)' }
                      }
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => void toggleIslandVisibleNative()}
                  className="rounded-full px-3 py-1 text-[11px]"
                  style={{ background: 'rgba(0, 122, 255, 0.11)', color: 'var(--kf-accent-blue)', fontWeight: 500 }}
                >
                  顶部灵动岛 (Alt+M)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeSheet();
                    void toggleWindowFullscreenNative();
                  }}
                  className="rounded-full px-3 py-1 text-[11px]"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                >
                  全屏 (F11)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void sendWindowsNotificationNative('KyanFocus', '系统通知已开启');
                    showToast('已发送通知');
                  }}
                  className="flex items-center gap-1 rounded-full px-3 py-1 text-[11px]"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
                >
                  <Bell className="h-3 w-3" />
                  <span>测试通知</span>
                </button>
              </div>
            </div>

            {/* GitHub Sync */}
            <div className="kf-surface-card flex flex-col gap-2 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  GitHub 同步
                </span>
                {isGitHubSyncConfigured({ repo: ghRepo, token: ghToken, branch: ghBranch }) && (
                  <span
                    className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px]"
                    style={{
                      background: 'rgba(0, 122, 255, 0.12)',
                      color: 'var(--kf-accent-blue)'
                    }}
                  >
                    已连接
                  </span>
                )}
              </div>
              <div className="grid grid-cols-[1fr_92px] gap-2">
                <input
                  value={ghRepo}
                  onChange={(e) => setGhRepo(e.target.value)}
                  placeholder="owner/repo"
                  className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                />
                <input
                  value={ghBranch}
                  onChange={(e) => setGhBranch(e.target.value)}
                  placeholder="main"
                  className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                />
              </div>
              <input
                type="password"
                value={ghToken}
                onChange={(e) => setGhToken(e.target.value)}
                placeholder="GitHub Token"
                className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
            </div>

            {/* Full Local Backup / Restore (.kyanbackup with Mistake Images) */}
            <div className="kf-surface-card flex items-center justify-between gap-2 p-3.5 text-[12px]">
              <span className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                本地备份（含错题原图）
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const json = exportFullLocalBackupJson();
                    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
                    const blobUrl = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = blobUrl;
                    a.download = `kyanfocus-${new Date().toISOString().slice(0, 10)}.kyanbackup`;
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
                    showToast('已导出完整本地备份包（含全部错题原图）');
                  }}
                  className="rounded-full px-3 py-1 text-[11px] font-medium"
                  style={{ background: 'rgba(0, 122, 255, 0.11)', color: 'var(--kf-accent-blue)' }}
                >
                  导出备份
                </button>
                <label
                  className="cursor-pointer rounded-full px-3 py-1 text-[11px]"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                >
                  <span>导入恢复</span>
                  <input
                    type="file"
                    accept=".kyanbackup,.json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          const res = importFullLocalBackupJson(reader.result);
                          if (!res.ok) showToast(res.error ?? '备份恢复失败');
                        }
                      };
                      reader.readAsText(f, 'utf-8');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Supabase */}
            <div className="kf-surface-card flex flex-col gap-2 p-3.5">
              <button
                type="button"
                onClick={() => setShowSupabaseOptional((v) => !v)}
                className="flex w-full items-center justify-between text-[12px]"
                style={{ color: 'var(--kf-text-secondary)' }}
              >
                <span className="font-medium">Supabase</span>
                {showSupabaseOptional ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {showSupabaseOptional && (
                <>
                  <input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="Project URL"
                    className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                    style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                  />
                  <input
                    type="password"
                    value={anonKey}
                    onChange={(e) => setAnonKey(e.target.value)}
                    placeholder="Anon Key"
                    className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                    style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                  />
                  <input
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="User UUID"
                    className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                    style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                  />
                </>
              )}
            </div>
          </>
        )}

        {tab === 'supervision' && (
          <div className="flex flex-col gap-3">
            {/* Guard Toggles */}
            <div className="kf-surface-card flex flex-col gap-2.5 p-3.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  窗口监控
                </span>
                <input
                  type="checkbox"
                  checked={guardConfig.enabled}
                  onChange={(e) => updateGuardConfig({ enabled: e.target.checked })}
                  className="h-4 w-4 accent-[#007AFF]"
                />
              </div>
              <div className="kf-hairline w-full" />
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  网课模式
                </span>
                <input
                  type="checkbox"
                  checked={guardConfig.lectureMode ?? true}
                  onChange={(e) => updateGuardConfig({ lectureMode: e.target.checked })}
                  className="h-4 w-4 accent-[#007AFF]"
                />
              </div>
              <div className="kf-hairline w-full" />
              <div className="flex items-center justify-between text-[12px]">
                <span style={{ color: 'var(--kf-text-secondary)' }}>
                  仅允许白名单
                </span>
                <input
                  type="checkbox"
                  checked={guardConfig.strictMode}
                  onChange={(e) => updateGuardConfig({ strictMode: e.target.checked })}
                  className="h-4 w-4 accent-[#007AFF]"
                />
              </div>
              <div className="kf-hairline w-full" />
              <div className="flex items-center justify-between text-[12px]">
                <span style={{ color: 'var(--kf-text-secondary)' }}>
                  hosts 域名屏蔽
                </span>
                <input
                  type="checkbox"
                  checked={guardConfig.enableHostsGuard}
                  onChange={(e) => updateGuardConfig({ enableHostsGuard: e.target.checked })}
                  className="h-4 w-4 accent-[#007AFF]"
                />
              </div>
            </div>

            {/* Visual Running-App & Local .exe Manual Whitelist Picker */}
            <div className="kf-surface-card flex flex-col gap-2.5 p-3.5 text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  白名单 · {guardConfig.whitelistProcesses.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handlePickExeNative()}
                    className="flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px]"
                    style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                  >
                    <FolderOpen className="h-3 w-3" />
                    <span>选 .exe</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void scanRunningApps()}
                    className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px]"
                    style={{ background: 'rgba(0, 122, 255, 0.11)', color: 'var(--kf-accent-blue)' }}
                  >
                    <RefreshCw className={`h-3 w-3 ${scanningApps ? 'animate-spin' : ''}`} />
                    <span>扫描窗口</span>
                  </button>
                </div>
              </div>

              {runningApps.length > 0 && (
                <div className="flex max-h-[144px] flex-col gap-1 overflow-y-auto pr-1">
                  {runningApps.map((app) => {
                    const checked = isWhitelisted(app.processName);
                    return (
                      <button
                        key={app.processName}
                        type="button"
                        onClick={() => toggleWhitelistProcess(app.processName)}
                        className="flex items-center justify-between gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors"
                        style={{
                          background: checked ? 'rgba(0, 122, 255, 0.09)' : 'var(--kf-fill-control)'
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[12px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                            {app.windowTitle}
                          </div>
                          <div className="truncate text-[10px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                            {app.processName}
                          </div>
                        </div>
                        <span
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                          style={
                            checked
                              ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF' }
                              : { border: '1.5px solid var(--kf-separator)' }
                          }
                        >
                          {checked && <Check className="h-2.5 w-2.5" strokeWidth={2.8} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex gap-1.5">
                <input
                  value={customProcInput}
                  onChange={(e) => setCustomProcInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddCustomProcess()}
                  placeholder="进程名"
                  className="min-w-0 flex-1 rounded-[9px] px-3 py-1.5 text-[11px] outline-none"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                />
                <button
                  type="button"
                  onClick={handleAddCustomProcess}
                  className="flex shrink-0 items-center gap-1 rounded-[9px] px-3 py-1.5 text-[11px] font-medium text-white"
                  style={{ background: 'var(--kf-accent-blue)' }}
                >
                  <Plus className="h-3 w-3" />
                  <span>添加</span>
                </button>
              </div>

              <input
                value={whitelistFilter}
                onChange={(e) => setWhitelistFilter(e.target.value)}
                placeholder="筛选白名单"
                className="rounded-[9px] px-3 py-1 text-[11px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />

              <div className="flex max-h-[96px] flex-wrap gap-1.5 overflow-y-auto pt-0.5">
                {guardConfig.whitelistProcesses
                  .filter((p) => !whitelistFilter.trim() || p.toLowerCase().includes(whitelistFilter.trim().toLowerCase()))
                  .map((proc) => (
                    <span
                      key={proc}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px]"
                      style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
                    >
                      <span>{proc}</span>
                      <button
                        type="button"
                        onClick={() => toggleWhitelistProcess(proc)}
                        className="rounded-full p-0.5 hover:bg-black/10 hover:text-[var(--kf-accent-red)] dark:hover:bg-white/10"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))}
              </div>
            </div>

            <div className="kf-surface-card flex flex-col gap-2 p-3.5 text-[12px]">
              <label style={{ color: 'var(--kf-text-secondary)' }}>学习免检词</label>
              <input
                value={studyKeywordsText}
                onChange={(e) => setStudyKeywordsText(e.target.value)}
                className="rounded-[9px] px-3 py-1.5 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
              <label style={{ color: 'var(--kf-text-secondary)' }}>拦截关键词</label>
              <input
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                className="rounded-[9px] px-3 py-1.5 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
              <label style={{ color: 'var(--kf-text-secondary)' }}>屏蔽域名</label>
              <input
                value={domainsText}
                onChange={(e) => setDomainsText(e.target.value)}
                className="rounded-[9px] px-3 py-1.5 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
            </div>

            {/* Live Verification & Safe Hosts Restore Row */}
            <div className="flex flex-wrap items-center gap-2">
              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                onClick={() => {
                  closeSheet();
                  void simulateGuardEscalation('warning_15s');
                }}
                className="rounded-full px-3 py-1.5 text-[12px]"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              >
                演练 15s 预警
              </motion.button>
              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                onClick={() => {
                  closeSheet();
                  void simulateGuardEscalation('locked_30s');
                }}
                className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium"
                style={{ background: 'rgba(0, 122, 255, 0.11)', color: 'var(--kf-accent-blue)' }}
              >
                <Shield className="h-3.5 w-3.5" />
                <span>演练 30s 屏幕使用时间锁</span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                onClick={async () => {
                  const res = await restoreHostsGuardNative();
                  showToast(res.message);
                }}
                className="ml-auto flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px]"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
              >
                <RotateCcw className="h-3 w-3" />
                <span>还原 hosts</span>
              </motion.button>
            </div>

            {violations.length > 0 && (
              <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                累计违规/强行放弃存档：{violations.length} 条（最新：{violations[0].abandonReason}）
              </div>
            )}
          </div>
        )}

        {tab === 'ai_ota' && (
          <div className="flex flex-col gap-3">
            <div className="kf-surface-card flex flex-col gap-2.5 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  网页 AI
                </span>
                <button
                  type="button"
                  onClick={() => {
                    closeSheet();
                    void openSnipCapture();
                  }}
                  className="flex items-center gap-1 text-[11px] font-medium hover:underline"
                  style={{ color: 'var(--kf-accent-blue)' }}
                >
                  <Scissors className="h-3 w-3" />
                  <span>截屏答疑</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {WEB_AI_TARGETS.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => setAiUrl(t.url)}
                    className="rounded-full px-3 py-1 text-[11px]"
                    style={
                      aiUrl === t.url
                        ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF', fontWeight: 500 }
                        : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                    }
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <input
                value={aiUrl}
                onChange={(e) => setAiUrl(e.target.value)}
                placeholder="https://gemini.google.com/app"
                className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
            </div>

            <div className="kf-surface-card flex flex-col gap-2.5 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  软件更新 · v{APP_CURRENT_VERSION}
                </span>
                <button
                  type="button"
                  onClick={() => openSheet('update')}
                  className="flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium"
                  style={{ background: 'rgba(0, 122, 255, 0.11)', color: 'var(--kf-accent-blue)' }}
                >
                  <Download className="h-3 w-3" />
                  <span>检查更新</span>
                </button>
              </div>
              <input
                value={mirror}
                onChange={(e) => setMirror(e.target.value)}
                placeholder="更新镜像前缀（如 https://ghproxy.net/）"
                className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
            </div>
          </div>
        )}

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          disabled={testing}
          onClick={() => void handleSave()}
          className="w-full rounded-[12px] py-2.5 text-[14px] font-medium text-white disabled:opacity-60"
          style={{ background: 'var(--kf-accent-blue)' }}
        >
          {testing ? '正在校验同步通道…' : '保存设置'}
        </motion.button>
      </div>
    </BottomSheet>
  );
}
