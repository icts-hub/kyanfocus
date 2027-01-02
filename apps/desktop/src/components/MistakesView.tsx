import { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { diffDays, type MasteryLevel } from '@scheduler';
import { useKyanStore } from '../store/useKyanStore';
import { ArticleVocabReader } from './ArticleVocabReader';
import { RealPastReadingPanel } from './RealPastReadingPanel';
import { StudyMaterialCardsView } from './StudyMaterialCardsView';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

export function MistakesView() {
  const {
    mistakes,
    contextVocabCards,
    selectedDate,
    reviewMistakeCard,
    reviewContextVocabCard,
    addContextVocabCard,
    openSheet,
    getSubjectNames
  } = useKyanStore();
  const subjectNames = getSubjectNames();
  const [filter, setFilter] = useState<'mistakes' | 'reading' | 'cards' | 'vocab'>('mistakes');
  const [mistakeScope, setMistakeScope] = useState<'due' | 'all'>('due');
  const [readingMode, setReadingMode] = useState<'past' | 'custom'>('past');
  const [newWord, setNewWord] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newExample, setNewExample] = useState('');

  const activeCards = mistakes.filter((m) => !m.archived);
  const visible =
    mistakeScope === 'due'
      ? activeCards.filter((m) => diffDays(m.nextReviewDate, selectedDate) >= 0)
      : activeCards;

  const submitVocab = () => {
    if (!newWord.trim() || !newMeaning.trim()) return;
    addContextVocabCard({
      word: newWord,
      examMeaning: newMeaning,
      example: newExample || `真题原句：${newWord}`
    });
    setNewWord('');
    setNewMeaning('');
    setNewExample('');
  };

  return (
    <div className="kf-scroll flex h-full flex-1 flex-col gap-6 px-11 pb-10 pt-14">
      <header className="flex items-center justify-between">
        <div>
          <h1
            className="font-bold tracking-[-0.025em]"
            style={{ fontSize: 30, lineHeight: '36px', color: 'var(--kf-text-primary)' }}
          >
            {filter === 'reading'
              ? '真题阅读与以文记词'
              : filter === 'cards'
              ? '考研资料卡片'
              : filter === 'vocab'
              ? '英一熟词僻义'
              : '错题队列'}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="grid grid-cols-4 rounded-full p-[3px]"
            style={{ width: 320, height: 32, background: 'var(--kf-fill-control)' }}
          >
            {(
              [
                ['mistakes', '错题本'],
                ['reading', '真题阅读'],
                ['cards', '资料卡片'],
                ['vocab', '熟词僻义']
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

      {filter === 'reading' ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            {(
              [
                ['past', '历年英一真题阅读 (2019–2025 · 8篇)'],
                ['custom', '精编语境短文 & AI 生文 (6篇+)']
              ] as const
            ).map(([mode, lbl]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setReadingMode(mode)}
                className="rounded-full px-3.5 py-1.5 text-[12px]"
                style={
                  readingMode === mode
                    ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                    : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                }
              >
                {lbl}
              </button>
            ))}
          </div>
          {readingMode === 'past' ? <RealPastReadingPanel /> : <ArticleVocabReader />}
        </div>
      ) : filter === 'cards' ? (
        <StudyMaterialCardsView />
      ) : filter === 'vocab' ? (
        <div className="flex flex-col gap-3">
          {/* 1-Line Quick Context Vocab Capture */}
          <div className="kf-surface-card grid grid-cols-12 items-center gap-2 px-4 py-3">
            <input
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="真题生词 / 熟词"
              className="col-span-3 rounded-[10px] px-3 py-1.5 text-[13px] outline-none"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
            />
            <input
              value={newMeaning}
              onChange={(e) => setNewMeaning(e.target.value)}
              placeholder="考研僻义"
              className="col-span-3 rounded-[10px] px-3 py-1.5 text-[13px] outline-none"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
            />
            <input
              value={newExample}
              onChange={(e) => setNewExample(e.target.value)}
              placeholder="真题原句（选填）"
              className="col-span-4 rounded-[10px] px-3 py-1.5 text-[13px] outline-none"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
            />
            <motion.button
              type="button"
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={submitVocab}
              className="col-span-2 rounded-full py-1.5 text-[12px] font-medium text-white"
              style={{ background: 'var(--kf-accent-blue)' }}
            >
              收入词库
            </motion.button>
          </div>

          {contextVocabCards.map((v) => (
            <div
              key={v.id}
              className="kf-surface-card flex items-start justify-between gap-5 px-6 py-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2.5">
                  <span className="text-[16px] font-semibold" style={{ color: 'var(--kf-text-primary)' }}>
                    {v.word}
                  </span>
                  <span className="text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    常见义：{v.familiarMeaning}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                    style={{
                      background: 'rgba(0, 122, 255, 0.1)',
                      color: 'var(--kf-accent-blue)'
                    }}
                  >
                    {v.examMeaning}
                  </span>
                </div>
                <p className="mt-1.5 text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
                  {v.example}
                </p>
                {v.logicTip && (
                  <p className="mt-1 text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    {v.logicTip}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5 self-center">
                {(
                  [
                    ['forgot', '忘记'],
                    ['fuzzy', '模糊'],
                    ['mastered', '掌握']
                  ] as Array<[MasteryLevel, string]>
                ).map(([lvl, label]) => {
                  const selected = v.masteryLevel === lvl;
                  return (
                    <motion.button
                      key={lvl}
                      type="button"
                      whileTap={TAP_FEEDBACK}
                      transition={IOS_SPRING}
                      onClick={() => reviewContextVocabCard(v.id, lvl)}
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
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            {(
              [
                ['due', '今日到期'],
                ['all', `全部错题 (${activeCards.length})`]
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMistakeScope(k)}
                className="rounded-full px-3 py-1 text-[12px]"
                style={
                  mistakeScope === k
                    ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                    : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                }
              >
                {lbl}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="kf-surface-card px-8 py-12 text-center">
              <div className="text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                {mistakeScope === 'due' ? '今日到期错题已清零' : '暂无错题'}
              </div>
            </div>
          ) : (
            visible.map((card) => (
              <div
                key={card.id}
                className="kf-surface-card flex items-start justify-between gap-5 px-6 py-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    <span>{subjectNames[card.subject]}</span>
                    <span>·</span>
                    <span className="kf-tabular">下次复查 {card.nextReviewDate}</span>
                    <span>·</span>
                    <span className="kf-tabular">间隔 {card.intervalDays} 天</span>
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
      )}
    </div>
  );
}
