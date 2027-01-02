import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Languages, BookOpen, BookMarked, X } from 'lucide-react';
import {
  REAL_ENGLISH1_READINGS,
  extractSentenceForWord,
  tokenizePassageParagraph,
  type MasteryLevel,
  type PassageTargetWord,
  type RealEnglish1Reading
} from '@scheduler';
import { useKyanStore } from '../store/useKyanStore';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

interface InspectedWord {
  word: string;
  familiarMeaning: string;
  examMeaning: string;
  collocation: string;
  sentence: string;
  isCustom: boolean;
}

export function RealPastReadingPanel() {
  const {
    contextVocabCards,
    completedPassageDates,
    gradeWordFromPassage,
    completeVocabPassage,
    addMistakeCard
  } = useKyanStore();

  const [activeId, setActiveId] = useState<string>(REAL_ENGLISH1_READINGS[0].id);
  const [showTranslation, setShowTranslation] = useState(false);
  const [showLongSentences, setShowLongSentences] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [inspected, setInspected] = useState<InspectedWord | null>(null);
  const [customMeaning, setCustomMeaning] = useState('');

  const paper: RealEnglish1Reading = useMemo(
    () => REAL_ENGLISH1_READINGS.find((r) => r.id === activeId) ?? REAL_ENGLISH1_READINGS[0],
    [activeId]
  );

  const switchPaper = (id: string) => {
    setActiveId(id);
    setShowTranslation(false);
    setShowLongSentences(false);
    setInspected(null);
  };

  const answeredCount = paper.questions.filter((q) => answers[`${paper.id}-${q.no}`] !== undefined).length;
  const correctCount = paper.questions.filter(
    (q) => answers[`${paper.id}-${q.no}`] === q.correctIndex
  ).length;
  const isDone = Boolean(completedPassageDates[paper.id]);

  const handleWordClick = (
    rawWord: string,
    paragraph: string,
    target: PassageTargetWord | null,
    userCard: { word: string; examMeaning?: string; familiarMeaning?: string } | null
  ) => {
    const sentence = extractSentenceForWord(paragraph, rawWord);
    if (target) {
      setInspected({
        word: target.word,
        familiarMeaning: target.familiarMeaning,
        examMeaning: target.examMeaning,
        collocation: target.collocation || '',
        sentence,
        isCustom: false
      });
      setCustomMeaning('');
      return;
    }
    if (userCard) {
      setInspected({
        word: userCard.word,
        familiarMeaning: userCard.familiarMeaning || '词库已录',
        examMeaning: userCard.examMeaning || '',
        collocation: '',
        sentence,
        isCustom: false
      });
      setCustomMeaning('');
      return;
    }
    setInspected({
      word: rawWord.toLowerCase(),
      familiarMeaning: '真题生词',
      examMeaning: '',
      collocation: '',
      sentence,
      isCustom: true
    });
    setCustomMeaning('');
  };

  const handleGradeWord = (mastery: MasteryLevel) => {
    if (!inspected) return;
    gradeWordFromPassage({
      word: inspected.word,
      familiarMeaning: inspected.familiarMeaning,
      examMeaning: inspected.isCustom ? customMeaning.trim() || '真题待查' : inspected.examMeaning,
      example: inspected.sentence,
      logicTip: inspected.collocation ? `${paper.paperLabel} · ${inspected.collocation}` : paper.paperLabel,
      mastery
    });
    setInspected(null);
  };

  const handleComplete = () => {
    completeVocabPassage({
      id: paper.id,
      title: paper.title,
      zhTitle: paper.zhTitle,
      topic: paper.topic,
      estimatedMinutes: paper.estimatedMinutes,
      targetWords: paper.targetWords,
      paragraphs: paper.paragraphs,
      zhTranslation: paper.zhTranslation
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Real Past Paper Year Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        {REAL_ENGLISH1_READINGS.map((r) => {
          const active = r.id === paper.id;
          const done = Boolean(completedPassageDates[r.id]);
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => switchPaper(r.id)}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] transition-colors"
              style={
                active
                  ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF', fontWeight: 500 }
                  : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
              }
            >
              {done && <Check className="h-3 w-3" strokeWidth={2.5} />}
              <span>{r.paperLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Main Real Reading Passage Card */}
      <article className="kf-surface-card flex flex-col gap-5 px-7 py-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
              <span className="font-medium" style={{ color: 'var(--kf-accent-blue)' }}>
                {paper.paperLabel}
              </span>
              <span>·</span>
              <span>{paper.topic}</span>
              <span>·</span>
              <span className="kf-tabular">{paper.questions.length} 道真题</span>
              {answeredCount > 0 && (
                <>
                  <span>·</span>
                  <span className="kf-tabular font-medium" style={{ color: 'var(--kf-accent-blue)' }}>
                    正确 {correctCount}/{answeredCount}
                  </span>
                </>
              )}
            </div>
            <h2
              className="mt-1 text-[20px] font-semibold tracking-[-0.02em]"
              style={{ color: 'var(--kf-text-primary)' }}
            >
              {paper.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLongSentences((v) => !v)}
              className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px]"
              style={
                showLongSentences
                  ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                  : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
              }
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>长难句</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTranslation((v) => !v)}
              className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px]"
              style={
                showTranslation
                  ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                  : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
              }
            >
              <Languages className="h-3.5 w-3.5" />
              <span>{showTranslation ? '隐藏译文' : '译文'}</span>
            </button>
          </div>
        </div>

        {/* Clickable Exam Excerpts */}
        <div className="flex flex-col gap-3.5">
          {paper.paragraphs.map((para, pIdx) => {
            const tokens = tokenizePassageParagraph(para, paper.targetWords, contextVocabCards);
            return (
              <div key={pIdx} className="flex flex-col gap-2">
                <p className="text-[15.5px] leading-[1.86]" style={{ color: 'var(--kf-text-primary)' }}>
                  {tokens.map((tok, tIdx) => {
                    if (!tok.isWord) return <span key={tIdx}>{tok.text}</span>;
                    const highlighted = Boolean(tok.target || tok.userCard);
                    const selected =
                      inspected &&
                      (inspected.word.toLowerCase() === tok.normalized ||
                        inspected.word.toLowerCase() === tok.target?.word.toLowerCase());
                    return (
                      <span
                        key={tIdx}
                        onClick={() => handleWordClick(tok.text, para, tok.target, tok.userCard)}
                        className="cursor-pointer rounded-[4px] px-[1px] transition-colors hover:bg-[#007AFF]/10"
                        style={
                          selected
                            ? { background: 'rgba(0, 122, 255, 0.18)', color: 'var(--kf-accent-blue)', fontWeight: 600 }
                            : highlighted
                            ? {
                                textDecoration: 'underline',
                                textDecorationColor: 'rgba(0, 122, 255, 0.55)',
                                textUnderlineOffset: '4px',
                                textDecorationThickness: '1.5px',
                                fontWeight: 500
                              }
                            : undefined
                        }
                      >
                        {tok.text}
                      </span>
                    );
                  })}
                </p>

                {showTranslation && paper.zhTranslation[pIdx] && (
                  <p
                    className="rounded-[10px] px-3.5 py-2 text-[13px] leading-relaxed"
                    style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
                  >
                    {paper.zhTranslation[pIdx]}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Inline Word Inspector (Click any word in the past paper -> Ebbinghaus vocab queue) */}
        {inspected && (
          <div
            className="flex flex-col gap-2.5 rounded-[14px] p-4"
            style={{
              background: 'rgba(0, 122, 255, 0.07)',
              border: '0.5px solid rgba(0, 122, 255, 0.22)'
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[15px] font-semibold" style={{ color: 'var(--kf-accent-blue)' }}>
                  {inspected.word}
                </span>
                {!inspected.isCustom && (
                  <>
                    <span className="text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                      常见：{inspected.familiarMeaning}
                    </span>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[12px] font-medium"
                      style={{ background: 'var(--kf-bg-card)', color: 'var(--kf-text-primary)' }}
                    >
                      真题考义：{inspected.examMeaning}
                    </span>
                  </>
                )}
              </div>
              <button type="button" onClick={() => setInspected(null)} style={{ color: 'var(--kf-text-tertiary)' }}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {inspected.isCustom && (
              <input
                value={customMeaning}
                onChange={(e) => setCustomMeaning(e.target.value)}
                placeholder="输入释义，点下方掌握度即连同真题原句收入词库"
                className="rounded-[10px] px-3 py-1.5 text-[13px] outline-none"
                style={{ background: 'var(--kf-bg-card)', color: 'var(--kf-text-primary)' }}
              />
            )}
            <div className="text-[12px] italic" style={{ color: 'var(--kf-text-secondary)' }}>
              “{inspected.sentence}”
            </div>
            <div className="flex items-center gap-2">
              {(
                [
                  ['forgot', '忘记 · 1天', false],
                  ['fuzzy', '模糊 · 3天', false],
                  ['mastered', '掌握 · 7天', true]
                ] as const
              ).map(([lvl, lbl, primary]) => (
                <motion.button
                  key={lvl}
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  transition={IOS_SPRING}
                  onClick={() => handleGradeWord(lvl)}
                  className="rounded-full px-3.5 py-1 text-[12px]"
                  style={
                    primary
                      ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF', fontWeight: 500 }
                      : { background: 'var(--kf-bg-card)', color: 'var(--kf-text-primary)' }
                  }
                >
                  {lbl}
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {/* Long-Sentence Structural Breakdown */}
        {showLongSentences && paper.longSentences.length > 0 && (
          <div className="flex flex-col gap-2.5 rounded-[14px] p-4" style={{ background: 'var(--kf-fill-control)' }}>
            {paper.longSentences.map((ls, idx) => (
              <div key={idx} className="flex flex-col gap-1.5 text-[13px]">
                <div className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  {ls.sentence}
                </div>
                <div className="text-[12px]" style={{ color: 'var(--kf-accent-blue)' }}>
                  {ls.structure}
                </div>
                <div className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                  {ls.translation}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Full Real Past-Paper Questions (Q21–Q25 / Q26–Q30) */}
        <div className="flex flex-col gap-4 border-t pt-5" style={{ borderColor: 'var(--kf-separator)' }}>
          {paper.questions.map((q) => {
            const key = `${paper.id}-${q.no}`;
            const picked = answers[key];
            const answered = picked !== undefined;
            const wrong = answered && picked !== q.correctIndex;
            return (
              <div key={q.no} className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-[14px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                    <span className="kf-tabular mr-1.5" style={{ color: 'var(--kf-accent-blue)' }}>
                      Q{q.no}.
                    </span>
                    {q.stem}
                  </div>
                  {wrong && (
                    <button
                      type="button"
                      onClick={() =>
                        addMistakeCard({
                          subject: 'english1',
                          bookRef: `${paper.paperLabel} Q${q.no}`,
                          pageNo: null,
                          questionNo: String(q.no),
                          coreInsight: `${q.stem} → 正解 [${String.fromCharCode(65 + q.correctIndex)}] ${q.options[q.correctIndex]}。${q.explanation}`,
                          errorCause: '思路断层',
                          errorTags: ['真题阅读错题'],
                          masteryLevel: 'forgot'
                        })
                      }
                      className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px]"
                      style={{ background: 'rgba(255, 59, 48, 0.1)', color: 'var(--kf-accent-red)' }}
                    >
                      <BookMarked className="h-3 w-3" />
                      <span>收错题</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {q.options.map((opt, idx) => {
                    const isPicked = picked === idx;
                    const isCorrect = idx === q.correctIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [key]: idx }))}
                        className="rounded-[10px] px-3 py-2 text-left text-[12.5px] transition-colors"
                        style={
                          answered && isCorrect
                            ? { background: 'rgba(0, 122, 255, 0.13)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                            : isPicked && !isCorrect
                            ? { background: 'rgba(255, 59, 48, 0.11)', color: 'var(--kf-accent-red)' }
                            : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                        }
                      >
                        [{String.fromCharCode(65 + idx)}] {opt}
                      </button>
                    );
                  })}
                </div>

                {answered && (
                  <div className="text-[12px] leading-relaxed" style={{ color: 'var(--kf-text-secondary)' }}>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Complete CTA */}
        <div className="flex items-center justify-between border-t pt-4" style={{ borderColor: 'var(--kf-separator)' }}>
          <div className="flex flex-wrap gap-1.5">
            {paper.targetWords.map((tw) => (
              <button
                key={tw.word}
                type="button"
                onClick={() => handleWordClick(tw.word, paper.paragraphs.join(' '), tw, null)}
                className="rounded-full px-2.5 py-0.5 text-[11px]"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
              >
                {tw.word}
              </button>
            ))}
          </div>

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={handleComplete}
            className="flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium text-white"
            style={{ background: 'var(--kf-accent-blue)' }}
          >
            <Check className="h-3.5 w-3.5" />
            <span>{isDone ? '二刷打卡' : `精读打卡 (+${paper.estimatedMinutes}m)`}</span>
          </motion.button>
        </div>
      </article>
    </div>
  );
}
