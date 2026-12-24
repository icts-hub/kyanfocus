import { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { diffDays, type MasteryLevel, type SubjectCode } from '@scheduler';
import { useKyanStore } from '../store/useKyanStore';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

const SUBJ_LABELS: Record<SubjectCode, string> = {
  math1: '数学一',
  mech841: '841 机械原理',
  english1: '英语一',
  politics: '政治'
};

export function MistakesView() {
  const { mistakes, selectedDate, reviewMistakeCard, openSheet } = useKyanStore();
  const [filter, setFilter] = useState<'due' | 'all'>('due');

  const activeCards = mistakes.filter((m) => !m.archived);
  const visible =
    filter === 'due'
      ? activeCards.filter((m) => diffDays(m.nextReviewDate, selectedDate) >= 0)
      : activeCards;

  return (
    <div className="kf-scroll flex h-full flex-1 flex-col gap-6 px-11 pb-10 pt-14">
      <header className="flex items-center justify-between">
        <div>
          <h1
            className="font-bold tracking-[-0.025em]"
            style={{ fontSize: 30, lineHeight: '36px', color: 'var(--kf-text-primary)' }}
          >
            错题队列
          </h1>
          <p className="mt-1 text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
            Anki-Lite 艾宾浩斯间隔算法（1 / 3 / 7 / 15 / 30 天）· 支持拖图到灵动岛一键入库
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="grid grid-cols-2 rounded-full p-[3px]"
            style={{ width: 170, height: 32, background: 'var(--kf-fill-control)' }}
          >
            {(
              [
                ['due', '今日到期'],
                ['all', '全部错题']
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className="rounded-full text-[12px]"
                style={{
                  background: filter === key ? 'var(--kf-bg-elevated)' : 'transparent',
                  color: filter === key ? 'var(--kf-text-primary)' : 'var(--kf-text-secondary)',
                  fontWeight: filter === key ? 500 : 400
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => openSheet('mistake')}
            className="flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-medium text-white"
            style={{ background: 'var(--kf-accent-blue)' }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>速记错题</span>
          </motion.button>
        </div>
      </header>

      <div className="flex flex-col gap-3">
        {visible.length === 0 ? (
          <div className="kf-surface-card px-8 py-12 text-center">
            <div className="text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
              {filter === 'due' ? '今日到期错题已全部清零' : '暂无错题记录'}
            </div>
            <p className="mt-1 text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
              可直接把题目截图拖入顶部灵动岛，或点击右上角「速记错题」录入。
            </p>
          </div>
        ) : (
          visible.map((card) => (
            <div
              key={card.id}
              className="kf-surface-card flex items-start justify-between gap-5 px-6 py-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                  <span>{SUBJ_LABELS[card.subject]}</span>
                  <span>·</span>
                  <span className="kf-tabular">下次复查 {card.nextReviewDate}</span>
                  <span>·</span>
                  <span className="kf-tabular">当前间隔 {card.intervalDays} 天</span>
                </div>
                <div className="mt-1 text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  {card.bookRef}
                  {card.pageNo ? ` P${card.pageNo}` : ''}
                  {card.questionNo ? ` #${card.questionNo}` : ''}
                </div>
                <p className="mt-1 text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
                  {card.coreInsight || '暂未填写核心思路备注'}
                </p>
                {card.errorTags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {card.errorTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full px-2.5 py-0.5 text-[11px]"
                        style={{
                          background: 'var(--kf-fill-control)',
                          color: 'var(--kf-text-secondary)'
                        }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {card.imageDataUrl && (
                <img
                  src={card.imageDataUrl}
                  alt="题目截图"
                  className="h-16 w-24 shrink-0 rounded-[10px] object-cover"
                  style={{ border: '0.5px solid var(--kf-separator)' }}
                />
              )}

              <div className="flex shrink-0 items-center gap-1.5 self-center">
                {(
                  [
                    ['forgot', '忘记'],
                    ['fuzzy', '模糊'],
                    ['mastered', '掌握']
                  ] as Array<[MasteryLevel, string]>
                ).map(([lvl, label]) => {
                  const selected = card.masteryLevel === lvl;
                  return (
                    <motion.button
                      key={lvl}
                      type="button"
                      whileTap={TAP_FEEDBACK}
                      transition={IOS_SPRING}
                      onClick={() => reviewMistakeCard(card.id, lvl)}
                      className="rounded-full px-3 py-1.5 text-[12px]"
                      style={
                        selected
                          ? {
                              background: 'rgba(0, 122, 255, 0.12)',
                              color: 'var(--kf-accent-blue)',
                              fontWeight: 500
                            }
                          : {
                              background: 'var(--kf-fill-control)',
                              color: 'var(--kf-text-secondary)'
                            }
                      }
                    >
                      {label}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
