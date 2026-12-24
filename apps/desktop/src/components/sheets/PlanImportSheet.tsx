import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Upload, Download, Copy, Sparkles, RefreshCw, Check, Smartphone, Globe } from 'lucide-react';
import syllabusData from '@syllabus';
import {
  buildAiSyllabusGeneratorPrompt,
  buildBuiltinTemplates,
  decodeSyncPairingCode,
  encodeSyncPairingCode,
  exportSyllabusToJson,
  parseImportedSyllabus
} from '@scheduler';
import { useKyanStore } from '../../store/useKyanStore';
import { isGitHubSyncConfigured, OFFICIAL_STATIC_PLANS } from '../../lib/githubSync';
import { openWebAiUrlBridge } from '../../lib/tauriBridge';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

type ImportTab = 'templates' | 'import' | 'sync';

/**
 * Universal Plan Import, Export, Built-In Multi-Major Templates & Cross-Device Pairing Sheet
 * Turns KyanFocus from a single-person app into an open multi-major/multi-goal platform
 * with <1s Windows <-> Android bidirectional sync.
 */
export function PlanImportSheet() {
  const {
    activeSheet,
    closeSheet,
    activeSyllabus,
    importActiveSyllabus,
    importPlanFromStaticUrl,
    githubSyncConfig,
    updateGitHubSyncConfig,
    subscribedPlanUrl,
    updateSubscribedPlanUrl,
    supabaseConfig,
    updateSupabaseConfig,
    webAiUrl,
    updateWebAiUrl,
    syncStatus,
    lastSyncedAt,
    pullCloudPlanSnapshot,
    showToast
  } = useKyanStore();

  const [tab, setTab] = useState<ImportTab>('templates');
  const [rawText, setRawText] = useState('');
  const [staticUrl, setStaticUrl] = useState(subscribedPlanUrl);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [resetOnImport, setResetOnImport] = useState(true);
  const [pairCodeInput, setPairCodeInput] = useState('');

  const hasGhSync = isGitHubSyncConfigured(githubSyncConfig);
  const hasSbSync = Boolean(supabaseConfig.url && supabaseConfig.anonKey && supabaseConfig.userId);
  const activeSyncLabel = hasGhSync
    ? `GitHub 私有仓 (${githubSyncConfig.repo})`
    : hasSbSync
    ? 'Supabase 免费层'
    : '本地离线模式';

  const templates = useMemo(() => buildBuiltinTemplates(syllabusData), []);
  const parsePreview = useMemo(
    () => (rawText.trim() ? parseImportedSyllabus(rawText) : null),
    [rawText]
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
        setTab('import');
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleCopyAiPrompt = async () => {
    const prompt = buildAiSyllabusGeneratorPrompt();
    try {
      await navigator.clipboard.writeText(prompt);
      showToast('已复制 AI 专属计划生成 Prompt · 粘贴到网页 AI 填入你的院校专业，再把结果粘回此处即可导入');
    } catch {
      showToast('已准备 AI 计划生成 Prompt');
    }
    if (webAiUrl) {
      await openWebAiUrlBridge(webAiUrl);
    }
  };

  const handleExportJson = () => {
    const json = exportSyllabusToJson(activeSyllabus);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSyllabus.planId || 'kyanfocus-plan'}.kyanplan.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出可分享的计划 JSON 文件（可直接发给同学或导入手机端）');
  };

  const handleFetchStaticUrl = async () => {
    if (!staticUrl.trim()) {
      showToast('请输入 GitHub Pages / Raw JSON 静态计划地址');
      return;
    }
    setFetchingUrl(true);
    await importPlanFromStaticUrl(staticUrl.trim(), resetOnImport);
    setFetchingUrl(false);
  };

  const handleCopyPairingCode = async () => {
    if (!hasGhSync && !hasSbSync) {
      showToast('请先在设置页配置 GitHub 私有仓同步（推荐）或 Supabase，再生成双端配对码');
      return;
    }
    const code = encodeSyncPairingCode({
      githubRepo: githubSyncConfig.repo,
      githubToken: githubSyncConfig.token,
      githubBranch: githubSyncConfig.branch || 'main',
      supabaseUrl: supabaseConfig.url,
      supabaseAnonKey: supabaseConfig.anonKey,
      userId: supabaseConfig.userId,
      webAiUrl,
      subscribedPlanUrl
    });
    try {
      await navigator.clipboard.writeText(code);
      showToast('已复制双端配对码（KYANPAIR2）· 打开手机端「监督与设置」一键粘贴即完成绑定');
    } catch {
      showToast('配对码已生成');
    }
  };

  const handleApplyPairingCode = () => {
    const res = decodeSyncPairingCode(pairCodeInput);
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    if (res.config.githubRepo && res.config.githubToken) {
      updateGitHubSyncConfig({
        repo: res.config.githubRepo,
        token: res.config.githubToken,
        branch: res.config.githubBranch || 'main'
      });
    }
    if (res.config.supabaseUrl && res.config.supabaseAnonKey) {
      updateSupabaseConfig({
        url: res.config.supabaseUrl,
        anonKey: res.config.supabaseAnonKey,
        userId: res.config.userId
      });
    }
    if (res.config.webAiUrl) updateWebAiUrl(res.config.webAiUrl);
    if (res.config.subscribedPlanUrl) {
      updateSubscribedPlanUrl(res.config.subscribedPlanUrl);
      setStaticUrl(res.config.subscribedPlanUrl);
    }
    setPairCodeInput('');
    showToast('配对码已导入，正在拉取最新双端数据…');
    void pullCloudPlanSnapshot(false);
  };

  return (
    <BottomSheet
      open={activeSheet === 'planImport'}
      title="计划导入与双端同步"
      subtitle="GitHub 静态计划订阅 · JSON / Markdown / CSV 导入 · GitHub 私有仓 ¥0 永不休眠同步"
      onClose={closeSheet}
    >
      <div className="flex flex-col gap-4">
        {/* Monochrome Segmented Control */}
        <div
          className="grid grid-cols-3 rounded-full p-[3px]"
          style={{ background: 'var(--kf-fill-control)' }}
        >
          {(
            [
              ['templates', '内置专业模板'],
              ['import', '导入自定义计划'],
              ['sync', '导出与双端同步']
            ] as Array<[ImportTab, string]>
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

        {tab === 'templates' && (
          <div className="flex flex-col gap-2.5">
            {templates.map((tpl) => {
              const isCurrent = activeSyllabus.planId === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className="kf-surface-card flex items-center justify-between gap-3 p-3.5"
                  style={{ borderColor: isCurrent ? 'var(--kf-accent-blue)' : undefined }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[14px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                        {tpl.name}
                      </span>
                      <span
                        className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px]"
                        style={
                          isCurrent
                            ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)' }
                            : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-tertiary)' }
                        }
                      >
                        {isCurrent ? '当前使用' : tpl.badge}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                      {tpl.description}
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    transition={IOS_SPRING}
                    onClick={() => importActiveSyllabus(tpl.syllabus, false)}
                    className="shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-medium"
                    style={
                      isCurrent
                        ? { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                        : { background: 'var(--kf-accent-blue)', color: '#FFFFFF' }
                    }
                  >
                    {isCurrent ? '重新应用' : '启用模板'}
                  </motion.button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'import' && (
          <div className="flex flex-col gap-3">
            {/* Public Static Hosting Plan Subscription (GitHub Pages / Raw JSON, Zero Token) */}
            <div className="kf-surface-card flex flex-col gap-2 p-3.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  <Globe className="h-3.5 w-3.5" style={{ color: 'var(--kf-accent-blue)' }} />
                  <span>静态托管计划 URL 订阅（GitHub Pages / Raw JSON · 免登录）</span>
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  value={staticUrl}
                  onChange={(e) => setStaticUrl(e.target.value)}
                  placeholder="https://raw.githubusercontent.com/.../plan.json"
                  className="min-w-0 flex-1 rounded-[9px] px-3 py-1.5 text-[12px] outline-none"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                />
                <motion.button
                  type="button"
                  disabled={fetchingUrl}
                  whileTap={TAP_FEEDBACK}
                  onClick={() => void handleFetchStaticUrl()}
                  className="shrink-0 rounded-[9px] px-3.5 py-1.5 text-[12px] font-medium text-white disabled:opacity-50"
                  style={{ background: 'var(--kf-accent-blue)' }}
                >
                  {fetchingUrl ? '拉取中…' : '拉取并订阅'}
                </motion.button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                  官方静态源：
                </span>
                {OFFICIAL_STATIC_PLANS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setStaticUrl(p.url)}
                    className="rounded-full px-2.5 py-0.5 text-[11px] transition-colors"
                    style={{
                      background: staticUrl === p.url ? 'rgba(0, 122, 255, 0.12)' : 'var(--kf-fill-control)',
                      color: staticUrl === p.url ? 'var(--kf-accent-blue)' : 'var(--kf-text-secondary)'
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label
                className="flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>选择文件 (.json / .md / .csv)</span>
                <input
                  type="file"
                  accept=".json,.md,.txt,.csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                onClick={() => void handleCopyAiPrompt()}
                className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium"
                style={{ background: 'rgba(0, 122, 255, 0.11)', color: 'var(--kf-accent-blue)' }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>用网页 AI 免费生成我的计划</span>
              </motion.button>
            </div>

            <textarea
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={[
                '直接粘贴 JSON、AI 返回的 ```json``` 代码块、CSV，或极简 Markdown 大纲：',
                '# 目标：浙江大学 计算机学院 | 起始日期：2026-12-24 | 考试日期：2027-12-20',
                '- 科目1：数学一',
                '- 科目2：408 计算机基础综合',
                '## 基础期',
                '- [408 计算机基础综合] 数据结构：线性表与树 | 王道408 | 12次 | 90分钟'
              ].join('\n')}
              className="w-full resize-none rounded-[12px] p-3 font-mono text-[12px] outline-none"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
            />

            {parsePreview && (
              <div
                className="kf-surface-card flex flex-col gap-1.5 p-3.5 text-[12px]"
                style={{
                  borderColor: parsePreview.ok ? 'var(--kf-accent-blue)' : 'var(--kf-accent-red)'
                }}
              >
                {parsePreview.ok ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--kf-accent-blue)' }}>
                        <Check className="h-3.5 w-3.5" />
                        <span>校验通过：{parsePreview.summary.planName}</span>
                      </span>
                      <span className="kf-tabular" style={{ color: 'var(--kf-text-tertiary)' }}>
                        {parsePreview.summary.totalStudyDays} 天 · {parsePreview.summary.unitCount} 个单元
                      </span>
                    </div>
                    <div style={{ color: 'var(--kf-text-secondary)' }}>
                      周期：{parsePreview.summary.startDate} → {parsePreview.summary.examDate} · 科目：
                      {Object.values(parsePreview.summary.subjectNames).join(' / ')}
                    </div>
                  </>
                ) : (
                  <div style={{ color: 'var(--kf-accent-red)' }}>{parsePreview.error}</div>
                )}
              </div>
            )}

            <label className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
              <input
                type="checkbox"
                checked={resetOnImport}
                onChange={(e) => setResetOnImport(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#007AFF]"
              />
              <span>导入新计划时清空旧的勾选/搁置记录（推荐切换新目标时勾选）</span>
            </label>

            <motion.button
              type="button"
              disabled={!parsePreview?.ok}
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={() => {
                if (parsePreview?.ok) {
                  importActiveSyllabus(parsePreview.syllabus, resetOnImport);
                }
              }}
              className="w-full rounded-[12px] py-2.5 text-[14px] font-medium text-white disabled:opacity-40"
              style={{ background: 'var(--kf-accent-blue)' }}
            >
              确认导入计划并同步至双端
            </motion.button>
          </div>
        )}

        {tab === 'sync' && (
          <div className="flex flex-col gap-3">
            <div className="kf-surface-card flex flex-col gap-2.5 p-4">
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="truncate font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  当前计划：{activeSyllabus.planName ?? activeSyllabus.profile.targetUniversity}
                </span>
                <span
                  className="kf-tabular shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px]"
                  style={{
                    background: hasGhSync || hasSbSync ? 'rgba(0, 122, 255, 0.12)' : 'var(--kf-fill-control)',
                    color: hasGhSync || hasSbSync ? 'var(--kf-accent-blue)' : 'var(--kf-text-tertiary)'
                  }}
                >
                  {syncStatus === 'syncing' ? '同步中…' : activeSyncLabel}
                </span>
              </div>
              <div className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                全自动双端唤醒已内置：任一端导入计划、勾选任务、搁置重排、复习错题或开启专注后，将自动发出唤醒信号（sync-pulse），另一端 4 秒内自动静默拉取并刷新（ETag 304 零配额），无需手动点击同步。
              </div>
              {lastSyncedAt && (
                <div className="kf-tabular text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                  最近同步：{lastSyncedAt.replace('T', ' ').slice(0, 19)}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={() => void pullCloudPlanSnapshot(false)}
                  className="flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-medium text-white"
                  style={{ background: 'var(--kf-accent-blue)' }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>立即双端同步</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={handleExportJson}
                  className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px]"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>导出分享 JSON</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={() => void handleCopyPairingCode()}
                  className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px]"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>复制手机配对码</span>
                </motion.button>
              </div>
            </div>

            <div className="kf-surface-card flex flex-col gap-2 p-3.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  粘贴配对码快速接入（兼容 KYANPAIR2 / KYANPAIR1）
                </span>
                <Copy className="h-3.5 w-3.5" style={{ color: 'var(--kf-text-tertiary)' }} />
              </div>
              <div className="flex gap-2">
                <input
                  value={pairCodeInput}
                  onChange={(e) => setPairCodeInput(e.target.value)}
                  placeholder="粘贴从另一台设备复制的 KYANPAIR2:... 配对码"
                  className="min-w-0 flex-1 rounded-[9px] px-3 py-1.5 text-[12px] outline-none"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                />
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  onClick={handleApplyPairingCode}
                  className="shrink-0 rounded-[9px] px-3.5 py-1.5 text-[12px] font-medium text-white"
                  style={{ background: 'var(--kf-accent-blue)' }}
                >
                  配对
                </motion.button>
              </div>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
