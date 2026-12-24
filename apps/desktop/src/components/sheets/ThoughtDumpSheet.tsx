import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useKyanStore } from '../../store/useKyanStore';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

export function ThoughtDumpSheet() {
  const { activeSheet, closeSheet, thoughts, addThought, toggleThoughtDone } = useKyanStore();
  const [input, setInput] = useState('');

  const handleAdd = () => {
    if (!input.trim()) return;
    addThought(input);
    setInput('');
  };

  return (
    <BottomSheet
      open={activeSheet === 'thought'}
      title="杂念暂存箱"
      subtitle="专注时记下即静音隐藏 · 休息倒计时自动轻推提醒"
      onClose={closeSheet}
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="记一件突发杂事… 如：18点前取菜鸟快递"
            className="flex-1 rounded-[12px] px-3.5 py-2.5 text-[13px] outline-none"
            style={{
              background: 'var(--kf-bg-card)',
              color: 'var(--kf-text-primary)',
              border: '0.5px solid var(--kf-separator)'
            }}
          />
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={handleAdd}
            className="rounded-[12px] px-4 py-2.5 text-[13px] font-medium text-white"
            style={{ background: 'var(--kf-accent-blue)' }}
          >
            暂存
          </motion.button>
        </div>

        <div className="kf-surface-card max-h-60 overflow-y-auto py-1">
          {thoughts.length === 0 ? (
            <div className="px-4 py-6 text-center text-[13px]" style={{ color: 'var(--kf-text-tertiary)' }}>
              暂无待清理杂念
            </div>
          ) : (
            thoughts.map((t, idx) => {
              const done = t.status === 'done';
              return (
                <div key={t.id}>
                  <button
                    type="button"
                    onClick={() => toggleThoughtDone(t.id)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left"
                  >
                    <span
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                      style={
                        done
                          ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF' }
                          : { border: '1.5px solid var(--kf-separator)' }
                      }
                    >
                      {done && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                    </span>
                    <span
                      className="min-w-0 flex-1 truncate text-[13px]"
                      style={{
                        color: done ? 'var(--kf-text-tertiary)' : 'var(--kf-text-primary)',
                        textDecoration: done ? 'line-through' : 'none'
                      }}
                    >
                      {t.content}
                    </span>
                    <span className="kf-tabular text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                      {t.capturedAt}
                    </span>
                  </button>
                  {idx < thoughts.length - 1 && (
                    <div className="pl-11">
                      <div className="kf-hairline w-full" />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
