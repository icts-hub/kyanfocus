import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, Scissors, Download, RotateCcw, ChevronDown, ChevronRight, Monitor, Bell } from 'lucide-react';
import { useKyanStore, type ThemeMode } from '../../store/useKyanStore';
import { isGitHubSyncConfigured, testGitHubSyncConnection } from '../../lib/githubSync';
import { testSupabaseConnection } from '../../lib/supabase';
import {
  getAutostartStatusNative,
  restoreHostsGuardNative,
  sendWindowsNotificationNative,
  setAutostartEnabledNative,
  toggleWindowFullscreenNative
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
  const [whitelistText, setWhitelistText] = useState(guardConfig.whitelistProcesses.join(', '));
  const [studyKeywordsText, setStudyKeywordsText] = useState((guardConfig.studyKeywords ?? []).join(', '));
  const [keywordsText, setKeywordsText] = useState(guardConfig.distractionKeywords.join(', '));
  const [testing, setTesting] = useState(false);
  const [autostartEnabled, setAutostartEnabled] = useState(false);
  const [autostartMsg, setAutostartMsg] = useState('');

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
    setWhitelistText(guardConfig.whitelistProcesses.join(', '));
    setStudyKeywordsText((guardConfig.studyKeywords ?? []).join(', '));
    setKeywordsText(guardConfig.distractionKeywords.join(', '));
    void getAutostartStatusNative().then((st) => {
      setAutostartEnabled(st.enabled);
      setAutostartMsg(st.message);
    });
  }, [activeSheet, githubSyncConfig, supabaseConfig, webAiUrl, otaMirrorPrefix, guardConfig]);

  const handleToggleAutostart = async (nextVal: boolean) => {
    const res = await setAutostartEnabledNative(nextVal);
    if (res.ok && res.status) {
      setAutostartEnabled(res.status.enabled);
      setAutostartMsg(res.status.message);
      showToast(res.status.message);
    } else {
      showToast(res.error ?? '仅 Windows 11 安装版支持设置系统开机自启');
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
      whitelistProcesses: parseCsv(whitelistText),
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
      title="偏好、监督与 OTA"
      subtitle="纯本地离线优先 · 严格 ¥0 持续成本"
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
                外观主题（随晨/午/夜自动微调环境色温）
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

            {/* Windows 11 Deep Native Integration Card */}
            <div className="kf-surface-card flex flex-col gap-2.5 p-3.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  <Monitor className="h-3.5 w-3.5" style={{ color: 'var(--kf-accent-blue)' }} />
                  <span>Windows 11 开机自启（原生注册表启动项）</span>
                </span>
                <input
                  type="checkbox"
                  checked={autostartEnabled}
                  onChange={(e) => void handleToggleAutostart(e.target.checked)}
                  className="h-4 w-4 accent-[#007AFF]"
                />
              </div>
              {autostartMsg && (
                <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                  {autostartMsg}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    closeSheet();
                    void toggleWindowFullscreenNative();
                  }}
                  className="rounded-full px-3 py-1 text-[11px]"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                >
                  切换全屏 (F11)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void sendWindowsNotificationNative(
                      'KyanFocus · Windows 11 系统通知已就绪',
                      '任务栏进度条、原生 Mica 材质、F11 全屏与桌面悬浮灵动岛已深度适配。'
                    );
                    showToast('已推送 Windows 11 原生系统通知');
                  }}
                  className="flex items-center gap-1 rounded-full px-3 py-1 text-[11px]"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
                >
                  <Bell className="h-3 w-3" />
                  <span>测试系统通知</span>
                </button>
              </div>
            </div>

            {/* Primary Recommended Sync: GitHub Private Data Repo (¥0, Never Pauses) */}
            <div className="kf-surface-card flex flex-col gap-2 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  GitHub 私有数据仓同步（推荐 · ¥0 永不休眠）
                </span>
                <span
                  className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px]"
                  style={{
                    background: isGitHubSyncConfigured({ repo: ghRepo, token: ghToken, branch: ghBranch })
                      ? 'rgba(0, 122, 255, 0.12)'
                      : 'var(--kf-fill-control)',
                    color: isGitHubSyncConfigured({ repo: ghRepo, token: ghToken, branch: ghBranch })
                      ? 'var(--kf-accent-blue)'
                      : 'var(--kf-text-tertiary)'
                  }}
                >
                  {isGitHubSyncConfigured({ repo: ghRepo, token: ghToken, branch: ghBranch })
                    ? '已就绪'
                    : 'ETag 0 消耗'}
                </span>
              </div>
              <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                仅需在 GitHub 生成单仓 Fine-grained PAT（仅授 Contents 读写），即可替代数据库实现双端计划同步与 6s 手机锁屏。
              </div>
              <div className="grid grid-cols-[1fr_92px] gap-2">
                <input
                  value={ghRepo}
                  onChange={(e) => setGhRepo(e.target.value)}
                  placeholder="owner/kyanfocus-data"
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
                placeholder="Fine-grained PAT (github_pat_... · 仅限私有数据仓)"
                className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
            </div>

            {/* Optional Secondary Sync: Supabase Realtime */}
            <div className="kf-surface-card flex flex-col gap-2 p-3.5">
              <button
                type="button"
                onClick={() => setShowSupabaseOptional((v) => !v)}
                className="flex w-full items-center justify-between text-[12px]"
                style={{ color: 'var(--kf-text-secondary)' }}
              >
                <span className="font-medium">备选通道：Supabase Realtime（可选 · 1 秒锁机）</span>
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
                    placeholder="https://<project-ref>.supabase.co"
                    className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                    style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                  />
                  <input
                    type="password"
                    value={anonKey}
                    onChange={(e) => setAnonKey(e.target.value)}
                    placeholder="Supabase Anon Public Key"
                    className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                    style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                  />
                  <input
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="User UUID（单用户 RLS 绑定，可选）"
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
                  Win32 前台窗口监控（15s 琥珀预警 → 30s 毛玻璃硬锁）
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
                  网课友好模式（默认开启：自动放行 B站/网盘/播放器 看网课）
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
                  极严纯白名单模式（关闭网课模式后，仅放行下方进程）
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
                  专注期写入系统 hosts 屏蔽摸鱼域名（结束/崩溃/OTA 自动还原）
                </span>
                <input
                  type="checkbox"
                  checked={guardConfig.enableHostsGuard}
                  onChange={(e) => updateGuardConfig({ enableHostsGuard: e.target.checked })}
                  className="h-4 w-4 accent-[#007AFF]"
                />
              </div>
            </div>

            {/* Editable Whitelist, Study Keywords, Distraction Keywords & Hosts Domains */}
            <div className="kf-surface-card flex flex-col gap-2 p-3.5 text-[12px]">
              <label style={{ color: 'var(--kf-text-secondary)' }}>
                网课 / 学习免检标题关键词（即使在 B站/YouTube 含这些词也永不拦截）
              </label>
              <input
                value={studyKeywordsText}
                onChange={(e) => setStudyKeywordsText(e.target.value)}
                className="rounded-[9px] px-3 py-1.5 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
              <label style={{ color: 'var(--kf-text-secondary)' }}>摸鱼窗口标题关键词</label>
              <input
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                className="rounded-[9px] px-3 py-1.5 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
              <label style={{ color: 'var(--kf-text-secondary)' }}>hosts 屏蔽摸鱼域名（逗号分隔）</label>
              <input
                value={domainsText}
                onChange={(e) => setDomainsText(e.target.value)}
                className="rounded-[9px] px-3 py-1.5 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
              <label style={{ color: 'var(--kf-text-secondary)' }}>学习白名单进程名（含常见播放器/网盘/浏览器）</label>
              <input
                value={whitelistText}
                onChange={(e) => setWhitelistText(e.target.value)}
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
                  ¥0 成本网页旗舰 AI 桥接地址（Alt + A 全局截屏接力）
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
                  <span>立即截屏答疑</span>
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
                placeholder="https://gemini.google.com/app 或 chatgpt.com / chat.deepseek.com"
                className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
            </div>

            <div className="kf-surface-card flex flex-col gap-2.5 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  GitHub Releases 免费双端 OTA（当前 v{APP_CURRENT_VERSION}）
                </span>
                <button
                  type="button"
                  onClick={() => openSheet('update')}
                  className="flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium"
                  style={{ background: 'rgba(0, 122, 255, 0.11)', color: 'var(--kf-accent-blue)' }}
                >
                  <Download className="h-3 w-3" />
                  <span>打开更新面板</span>
                </button>
              </div>
              <input
                value={mirror}
                onChange={(e) => setMirror(e.target.value)}
                placeholder="弱网更新源镜像前缀（可选，例如 https://ghfast.top/，留空直连）"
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
