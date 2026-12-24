import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import {
  addDays,
  parseSpotlightCommand,
  searchFormulas,
  type RolloverStrategy,
  type SubjectCode
} from '@scheduler';
import { useKyanStore } from '../store/useKyanStore';

/**
 * Spotlight Local Command Bar (Alt + Space / Ctrl + K)
 * Zero open/close animation lag (per Emil Kowalski rule: never animate high-frequency keyboard launchers).
 * 100% offline Chinese fuzzy parsing + built-in Math 1 & 841 Mechanical Principles formula lookup.
 */
export function SpotlightModal() {
  const {
    spotlightOpen,
    setSpotlightOpen,
    startFocus,
    applyRollover,
    shelveAndReflow,
    selectedDate,
    openSheet,
    addThought,
    showToast
  } = useKyanStore();

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (spotlightOpen) {
      setQuery('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [spotlightOpen]);

  const parsed = useMemo(() => parseSpotlightCommand(query), [query]);
  const quickFormulas = useMemo(
    () => (query.trim() ? searchFormulas(query) : searchFormulas('自由度')),
    [query]
  );

  if (!spotlightOpen) return null;

  const executeCommand = () => {
    const type = parsed.type as string;
    if (type === 'start_focus') {
      startFocus({
        title: `${parsed.subjectLabel as string} · Spotlight 快速专注`,
        subject: parsed.subject as SubjectCode,
        minutes: parsed.minutes as number,
        mode: parsed.mode as 'standard' | 'micro_start_10m'
      });
      setSpotlightOpen(false);
    } else if (type === 'shelve_days') {
      const days = parsed.days as number;
      shelveAndReflow({
        shelveStartDate: selectedDate,
        resumeDate: addDays(selectedDate, days),
        reason: `Spotlight 快捷搁置 ${days} 天`
      });
      setSpotlightOpen(false);
    } else if (type === 'reflow_from_today') {
      setSpotlightOpen(false);
      openSheet('shelve');
    } else if (type === 'defer_subject') {
      applyRollover(selectedDate, parsed.strategy as RolloverStrategy);
      setSpotlightOpen(false);
    } else if (type === 'log_mistake') {
      setSpotlightOpen(false);
      openSheet('mistake', {
        prefill: {
          subject: parsed.subject as SubjectCode,
          bookRef: parsed.bookRef as string,
          pageNo: parsed.pageNo as string | null,
          questionNo: parsed.questionNo as string | null
        }
      });
    } else if (type === 'thought_dump') {
      addThought(parsed.content as string);
      setSpotlightOpen(false);
    } else if (type === 'formula_lookup') {
      const first = (parsed.matches as Array<{ title: string; formula: string }>)[0];
      if (first) {
        void navigator.clipboard?.writeText(`${first.title}: ${first.formula}`);
        showToast(`已复制公式：${first.title}`);
      }
      setSpotlightOpen(false);
    } else {
      setSpotlightOpen(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/25 pt-[13vh] backdrop-blur-[6px]"
      onMouseDown={() => setSpotlightOpen(false)}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="kf-glass w-[620px] max-w-[92vw] overflow-hidden rounded-[20px]"
        style={{
          border: '0.75px solid var(--kf-separator)',
          boxShadow: '0 22px 54px -12px rgba(0, 0, 0, 0.24)'
        }}
      >
        <div className="flex items-center gap-3.5 px-5 py-4">
          <Search
            className="h-5 w-5 shrink-0"
            strokeWidth={1.6}
            style={{ color: 'var(--kf-text-tertiary)' }}
          />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setSpotlightOpen(false);
              if (e.key === 'Enter') executeCommand();
            }}
            placeholder="开 50 数学 · 搁置 7 天 · 从今天重排 · 记 错题 1000题 P14 · 杂 取快递 · 搜 自由度"
            className="w-full bg-transparent text-[18px] outline-none placeholder:text-[var(--kf-text-tertiary)]"
            style={{ color: 'var(--kf-text-primary)' }}
          />
          <span
            className="kf-tabular shrink-0 text-[11px]"
            style={{ color: 'var(--kf-text-tertiary)' }}
          >
            Alt + Space
          </span>
        </div>

        <div className="kf-hairline w-full" />

        <div className="flex flex-col gap-1 p-3">
          {/* Primary parsed action preview */}
          {query.trim() && (
            <button
              type="button"
              onClick={executeCommand}
              className="flex w-full items-center justify-between rounded-[10px] px-3 py-2.5 text-left"
              style={{ background: 'rgba(0, 122, 255, 0.10)' }}
            >
              <div className="min-w-0 flex-1 pr-3">
                <div className="truncate text-[14px] font-medium" style={{ color: 'var(--kf-accent-blue)' }}>
                  {parsed.type === 'start_focus'
                    ? `开启 ${parsed.minutes} 分钟「${parsed.subjectLabel}」专注并同步锁机`
                    : parsed.type === 'shelve_days'
                    ? `先搁置 ${parsed.days} 天（0 任务无红标），从 ${addDays(selectedDate, parsed.days as number)} 自动重排剩余计划`
                    : parsed.type === 'reflow_from_today'
                    ? `打开搁置与重排面板，清空旧欠账并从今日重新排程`
                    : parsed.type === 'defer_subject'
                    ? `按「${parsed.strategy === 'spread_phase' ? '均匀分摊本阶段' : '顺延至明日'}」重排 ${parsed.subjectLabel}`
                    : parsed.type === 'log_mistake'
                    ? `速记错题：${parsed.bookRef}${parsed.pageNo ? ` P${parsed.pageNo}` : ''}${parsed.questionNo ? ` #${parsed.questionNo}` : ''}`
                    : parsed.type === 'thought_dump'
                    ? `静音暂存杂念：「${parsed.content}」`
                    : parsed.type === 'formula_lookup'
                    ? `复制命中公式：${(parsed.matches as Array<{ title: string }>)[0]?.title}`
                    : `站内检索：「${query}」`}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--kf-text-secondary)' }}>
                  纯本地毫秒级中文解析 · 按 Enter 立即执行
                </div>
              </div>
              <span className="kf-tabular text-[12px] font-medium" style={{ color: 'var(--kf-accent-blue)' }}>
                ↵
              </span>
            </button>
          )}

          {/* Quick Syntax Examples when empty */}
          {!query.trim() && (
            <div className="flex flex-col gap-1">
              {[
                { cmd: '开 50 数学', desc: '立即开启 50 分钟数学一专注并唤起灵动岛' },
                { cmd: '搁置 7 天', desc: '暂时没空先休战 7 天（0 任务无红标），到期自动重排全部剩余计划' },
                { cmd: '记 错题 1000题 P14 #1.8', desc: '预填书名页码直接弹出艾宾浩斯速记抽屉' },
                { cmd: '杂 下课取机械原理真题快递', desc: '专注中静音暂存，休息时轻推提醒' }
              ].map((ex) => (
                <button
                  key={ex.cmd}
                  type="button"
                  onClick={() => setQuery(ex.cmd)}
                  className="flex items-center justify-between rounded-[10px] px-3 py-2 text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                >
                  <div>
                    <div className="text-[13px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                      {ex.cmd}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                      {ex.desc}
                    </div>
                  </div>
                  <span className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    指令
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Built-in Math 1 & 841 Formula Cards */}
          {quickFormulas.slice(0, 3).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(`${f.title}: ${f.formula}`);
                showToast(`已复制公式：${f.title}`);
                setSpotlightOpen(false);
              }}
              className="flex items-center justify-between rounded-[10px] px-3 py-2 text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
            >
              <div className="min-w-0 flex-1 pr-3">
                <div className="truncate text-[13px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  {f.title} · <span className="kf-tabular">{f.formula}</span>
                </div>
                <div className="truncate text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                  {f.note}
                </div>
              </div>
              <span className="kf-tabular shrink-0 text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                {f.subject === 'mech841' ? '841' : '数一'}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
