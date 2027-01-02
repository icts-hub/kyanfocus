import { useState } from 'react';
import { motion } from 'framer-motion';
import { FolderOpen, FileText, Link2, Play, Trash2, Plus } from 'lucide-react';
import { useKyanStore } from '../../store/useKyanStore';
import { launchStudyWorkspaceNative, pickLocalResourceNative } from '../../lib/tauriBridge';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

function deriveLabelFromTarget(target: string): string {
  const clean = target.trim();
  if (/^https?:\/\//i.test(clean)) {
    try {
      const u = new URL(clean);
      return `${u.hostname.replace(/^www\./, '')}${u.pathname === '/' ? '' : u.pathname.slice(0, 18)}`;
    } catch {
      return clean.slice(0, 28);
    }
  }
  const parts = clean.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || clean;
}

export function WorkspaceBindingSheet() {
  const {
    activeSheet,
    closeSheet,
    draftBindingTarget,
    subjectResources,
    taskResources,
    minimizeMainOnLaunch,
    setMinimizeMainOnLaunch,
    addResourceBinding,
    removeResourceBinding,
    getSubjectNames,
    showToast
  } = useKyanStore();

  const [urlInput, setUrlInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [scope, setScope] = useState<'unit' | 'subject'>('subject');

  const subject = draftBindingTarget?.subject ?? 'math1';
  const unitKey = draftBindingTarget?.unitKey;
  const subjectNames = getSubjectNames();
  const effectiveUnitKey = scope === 'unit' && unitKey ? unitKey : undefined;

  const subjectList = subjectResources[subject] ?? [];
  const unitList = unitKey ? taskResources[unitKey] ?? [] : [];

  const handlePickNative = async (mode: 'file' | 'folder') => {
    const picked = await pickLocalResourceNative(mode);
    if (!picked) return;
    addResourceBinding({
      subject,
      unitKey: effectiveUnitKey,
      label: labelInput.trim() || deriveLabelFromTarget(picked),
      target: picked
    });
    setLabelInput('');
  };

  const handleAddUrl = () => {
    const raw = urlInput.trim();
    if (!raw) return;
    addResourceBinding({
      subject,
      unitKey: effectiveUnitKey,
      label: labelInput.trim() || deriveLabelFromTarget(raw),
      target: raw
    });
    setUrlInput('');
    setLabelInput('');
  };

  const handleTestLaunch = async (target: string) => {
    const res = await launchStudyWorkspaceNative([target], false);
    showToast(res.message);
  };

  return (
    <BottomSheet
      open={activeSheet === 'workspace'}
      title={`学习资料绑定 · ${subjectNames[subject]}`}
      onClose={closeSheet}
    >
      <div className="flex flex-col gap-3.5">
        {unitKey && (
          <div
            className="grid grid-cols-2 rounded-full p-[3px]"
            style={{ background: 'var(--kf-fill-control)' }}
          >
            {(
              [
                ['subject', `${subjectNames[subject]} 通用`],
                ['unit', '仅当前章节']
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setScope(k)}
                className="rounded-full py-1.5 text-[12px]"
                style={
                  scope === k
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
        )}

        {/* Native Win11 File & Folder Pickers */}
        <div className="grid grid-cols-2 gap-2">
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => void handlePickNative('file')}
            className="flex items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-[13px] font-medium text-white"
            style={{ background: 'var(--kf-accent-blue)' }}
          >
            <FileText className="h-4 w-4" />
            <span>绑定 PDF / 视频 / 笔记</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => void handlePickNative('folder')}
            className="flex items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-[13px] font-medium"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          >
            <FolderOpen className="h-4 w-4" />
            <span>绑定资料文件夹</span>
          </motion.button>
        </div>

        {/* URL / Obsidian / OneNote Deep Link */}
        <div className="kf-surface-card flex flex-col gap-2 p-3">
          <div className="flex gap-2">
            <input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddUrl()}
              placeholder="网课网址 / obsidian:// / 本地路径"
              className="min-w-0 flex-1 rounded-[9px] px-3 py-1.5 text-[12px] outline-none"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
            />
            <button
              type="button"
              onClick={handleAddUrl}
              className="flex shrink-0 items-center gap-1 rounded-[9px] px-3 py-1.5 text-[12px] font-medium text-white"
              style={{ background: 'var(--kf-accent-blue)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>添加</span>
            </button>
          </div>
          <input
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            placeholder="自定义名称（可选）"
            className="rounded-[9px] px-3 py-1.5 text-[12px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />
        </div>

        {/* Bound Resources List */}
        <div className="kf-surface-card flex flex-col gap-2 p-3">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
              已绑定资料 · {subjectList.length + unitList.length}
            </span>
          </div>

          {subjectList.length === 0 && unitList.length === 0 ? (
            <div className="py-3 text-center text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
              暂无绑定资料
            </div>
          ) : (
            <div className="flex max-h-[180px] flex-col gap-1.5 overflow-y-auto">
              {[
                ...unitList.map((r) => ({ ...r, isUnit: true })),
                ...subjectList.map((r) => ({ ...r, isUnit: false }))
              ].map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-[10px] px-3 py-2"
                  style={{ background: 'var(--kf-fill-control)' }}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Link2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--kf-accent-blue)' }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                        {item.label}
                      </div>
                      <div className="truncate text-[10px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                        {item.isUnit ? '章节 · ' : '科目 · '}
                        {item.target}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleTestLaunch(item.target)}
                      title="测试打开"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-black/[0.06] text-[var(--kf-accent-blue)] dark:bg-white/10"
                    >
                      <Play className="h-3 w-3 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        removeResourceBinding({
                          subject,
                          unitKey: item.isUnit ? unitKey : undefined,
                          id: item.id
                        })
                      }
                      title="移除"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-black/[0.06] text-[var(--kf-text-tertiary)] hover:text-[var(--kf-accent-red)] dark:bg-white/10"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Minimize main window toggle */}
        <div className="kf-surface-card flex items-center justify-between px-3.5 py-2.5 text-[12px]">
          <span style={{ color: 'var(--kf-text-primary)' }}>启动资料后收起主窗口（保留顶部灵动岛）</span>
          <input
            type="checkbox"
            checked={minimizeMainOnLaunch}
            onChange={(e) => setMinimizeMainOnLaunch(e.target.checked)}
            className="h-4 w-4 accent-[#007AFF]"
          />
        </div>
      </div>
    </BottomSheet>
  );
}
