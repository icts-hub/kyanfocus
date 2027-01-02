import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Languages, Sparkles, Plus, Trash2, X } from 'lucide-react';
import {
  BUILTIN_VOCAB_PASSAGES,
  buildAiPassageGeneratorPrompt,
  extractSentenceForWord,
  parseImportedVocabPassage,
  tokenizePassageParagraph,
  type MasteryLevel,
  type PassageTargetWord,
  type VocabPassage
} from '@scheduler';
import { useKyanStore } from '../store/useKyanStore';
import { copyTextToClipboardBridge, openWebAiUrlBridge } from '../lib/tauriBridge';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

interface InspectedWord {
  word: string;
  familiarMeaning: string;
  examMeaning: string;
  collocation: string;
  sentence: string;
  isNewCustom: boolean;
}

export function ArticleVocabReader() {
  const {
    contextVocabCards,
    customPassages,
    completedPassageDates,
    selectedDate,
    webAiUrl,
    gradeWordFromPassage,
    addCustomPassage,
    deleteCustomPassage,
    completeVocabPassage,
    showToast
  } = useKyanStore();

  const allPassages: VocabPassage[] = useMemo(
    () => [...customPassages, ...BUILTIN_VOCAB_PASSAGES],
    [customPassages]
  );

  const [activeId, setActiveId] = useState<string>(allPassages[0]?.id ?? '');
  const [showTranslation, setShowTranslation] = useState(false);
  const [inspected, setInspected] = useState<InspectedWord | null>(null);
  const [customMeaningInput, setCustomMeaningInput] = useState('');
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');

  const passage = useMemo(
    () => allPassages.find((p) => p.id === activeId) ?? allPassages[0],
    [allPassages, activeId]
  );

  const switchPassage = (id: string) => {
    setActiveId(id);
    setShowTranslation(false);
    setInspected(null);
    setSelectedOption(null);
  };

  const handleGenerateAiPassage = async () => {
    const dueOrWeak = contextVocabCards
      .filter((c) => c.masteryLevel !== 'mastered' || c.nextReviewDate <= selectedDate)
      .slice(0, 8);
    const pool = dueOrWeak.length > 0 ? dueOrWeak : contextVocabCards.slice(0, 8);
    const prompt = buildAiPassageGeneratorPrompt(pool);
    await copyTextToClipboardBridge(prompt);
    await openWebAiUrlBridge(webAiUrl || 'https://gemini.google.com/app');
    showToast(`已用 ${pool.length} 个待背词生成短文 Prompt 并唤起网页 AI · 生成后点「导入文章」`);
  };

  const handleImportPassage = () => {
    const res = parseImportedVocabPassage(importText, contextVocabCards);
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    addCustomPassage(res.passage);
    setActiveId(res.passage.id);
    setImportText('');
    setImportOpen(false);
    setShowTranslation(false);
    setInspected(null);
    setSelectedOption(null);
  };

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
        isNewCustom: false
      });
      setCustomMeaningInput('');
      return;
    }
    if (userCard) {
      setInspected({
        word: userCard.word,
        familiarMeaning: userCard.familiarMeaning || '词库已收录',
        examMeaning: userCard.examMeaning || '',
        collocation: '',
        sentence,
        isNewCustom: false
      });
      setCustomMeaningInput('');
      return;
    }
    setInspected({
      word: rawWord.toLowerCase(),
      familiarMeaning: '文中点选生词',
      examMeaning: '',
      collocation: '',
      sentence,
      isNewCustom: true
    });
    setCustomMeaningInput('');
  };

  const handleGradeInspected = (mastery: MasteryLevel) => {
    if (!inspected) return;
    const meaning = inspected.isNewCustom
      ? customMeaningInput.trim() || '语境待查'
      : inspected.examMeaning;
    gradeWordFromPassage({
      word: inspected.word,
      familiarMeaning: inspected.familiarMeaning,
      examMeaning: meaning,
      example: inspected.sentence,
      logicTip: inspected.collocation ? `搭配：${inspected.collocation}` : '',
      mastery
    });
    setInspected(null);
  };

  if (!passage) return null;

  const isDone = Boolean(completedPassageDates[passage.id]);

  return (
    <div className="flex flex-col gap-4">
      {/* Passage Selector + ¥0 AI Passage Generator / Custom Article Import */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {allPassages.map((p) => {
            const active = p.id === passage.id;
            const done = Boolean(completedPassageDates[p.id]);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => switchPassage(p.id)}
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] transition-colors"
                style={
                  active
                    ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF', fontWeight: 500 }
                    : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                }
              >
                {done && <Check className="h-3 w-3" strokeWidth={2.5} />}
                <span>{p.zhTitle || p.title}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => void handleGenerateAiPassage()}
            className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium"
            style={{ background: 'rgba(0, 122, 255, 0.11)', color: 'var(--kf-accent-blue)' }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI 生成新短文</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => setImportOpen((v) => !v)}
            className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px]"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>导入文章</span>
          </motion.button>
        </div>
      </div>

      {/* Expandable Universal Article / AI-JSON Importer */}
      {importOpen && (
        <div className="kf-surface-card flex flex-col gap-2.5 p-4">
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="粘贴网页 AI 返回的 JSON，或任意《经济学人》/考研真题英文段落（自动高亮命中你的生词与 20 个熟词僻义）"
            className="resize-none rounded-[12px] p-3 text-[13px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="rounded-full px-3.5 py-1.5 text-[12px]"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
            >
              取消
            </button>
            <motion.button
              type="button"
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={handleImportPassage}
              className="rounded-full px-4 py-1.5 text-[12px] font-medium text-white"
              style={{ background: 'var(--kf-accent-blue)' }}
            >
              解析并开始精读
            </motion.button>
          </div>
        </div>
      )}

      {/* Main Editorial Reading Card */}
      <article className="kf-surface-card flex flex-col gap-5 px-7 py-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
              <span>{passage.topic}</span>
              <span>·</span>
              <span className="kf-tabular">{passage.targetWords.length} 个核心考词</span>
              <span>·</span>
              <span className="kf-tabular">约 {passage.estimatedMinutes}m</span>
              {isDone && (
                <>
                  <span>·</span>
                  <span style={{ color: 'var(--kf-accent-blue)' }}>已打卡 {completedPassageDates[passage.id]}</span>
                </>
              )}
            </div>
            <h2
              className="mt-1 text-[21px] font-semibold tracking-[-0.02em]"
              style={{ color: 'var(--kf-text-primary)' }}
            >
              {passage.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {passage.zhTranslation.length > 0 && (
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
                <span>{showTranslation ? '隐藏译文' : '对照译文'}</span>
              </button>
            )}
            {passage.isCustom && (
              <button
                type="button"
                onClick={() => {
                  deleteCustomPassage(passage.id);
                  setActiveId(BUILTIN_VOCAB_PASSAGES[0].id);
                }}
                title="删除自定义文章"
                className="flex h-8 w-8 items-center justify-center rounded-full"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-tertiary)' }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Interactive Highlighted Paragraphs (Click any word -> context popup + Ebbinghaus grade!) */}
        <div className="flex flex-col gap-4">
          {passage.paragraphs.map((para, pIdx) => {
            const tokens = tokenizePassageParagraph(para, passage.targetWords, contextVocabCards);
            return (
              <div key={pIdx} className="flex flex-col gap-2">
                <p
                  className="text-[16px] leading-[1.88] tracking-[0.005em]"
                  style={{ color: 'var(--kf-text-primary)' }}
                >
                  {tokens.map((tok, tIdx) => {
                    if (!tok.isWord) return <span key={tIdx}>{tok.text}</span>;
                    const isHighlighted = Boolean(tok.target || tok.userCard);
                    const isSelected =
                      inspected &&
                      (inspected.word.toLowerCase() === tok.normalized ||
                        inspected.word.toLowerCase() === tok.target?.word.toLowerCase());
                    return (
                      <span
                        key={tIdx}
                        onClick={() => handleWordClick(tok.text, para, tok.target, tok.userCard)}
                        className="cursor-pointer rounded-[4px] px-[1px] transition-colors hover:bg-[#007AFF]/10"
                        style={
                          isSelected
                            ? {
                                background: 'rgba(0, 122, 255, 0.18)',
                                color: 'var(--kf-accent-blue)',
                                fontWeight: 600
                              }
                            : isHighlighted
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

                {showTranslation && passage.zhTranslation[pIdx] && (
                  <p
                    className="rounded-[10px] px-3.5 py-2 text-[13px] leading-relaxed"
                    style={{
                      background: 'var(--kf-fill-control)',
                      color: 'var(--kf-text-secondary)'
                    }}
                  >
                    {passage.zhTranslation[pIdx]}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Inline Context Word Popover Card (Click any word in the passage to grade into Ebbinghaus!) */}
        {inspected && (
          <div
            className="flex flex-col gap-2.5 rounded-[14px] p-4"
            style={{
              background: 'rgba(0, 122, 255, 0.07)',
              border: '0.5px solid rgba(0, 122, 255, 0.22)'
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[16px] font-semibold" style={{ color: 'var(--kf-accent-blue)' }}>
                  {inspected.word}
                </span>
                {!inspected.isNewCustom && (
                  <>
                    <span className="text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                      常见：{inspected.familiarMeaning}
                    </span>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[12px] font-medium"
                      style={{ background: 'var(--kf-bg-card)', color: 'var(--kf-text-primary)' }}
                    >
                      考义：{inspected.examMeaning}
                    </span>
                  </>
                )}
                {inspected.collocation && (
                  <span className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                    · {inspected.collocation}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setInspected(null)}
                className="rounded-full p-1"
                style={{ color: 'var(--kf-text-tertiary)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {inspected.isNewCustom && (
              <input
                value={customMeaningInput}
                onChange={(e) => setCustomMeaningInput(e.target.value)}
                placeholder="输入该词在当前句中的含义，点下方掌握度即连同原句收入词库"
                className="rounded-[10px] px-3 py-1.5 text-[13px] outline-none"
                style={{ background: 'var(--kf-bg-card)', color: 'var(--kf-text-primary)' }}
              />
            )}

            <div className="text-[12px] italic" style={{ color: 'var(--kf-text-secondary)' }}>
              “{inspected.sentence}”
            </div>

            <div className="flex items-center gap-2 pt-0.5">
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
                  onClick={() => handleGradeInspected(lvl)}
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

        {/* 1 Authentic Kaoyan Paraphrase Check Question */}
        {passage.checkQuestion && (
          <div className="flex flex-col gap-2.5 border-t pt-4" style={{ borderColor: 'var(--kf-separator)' }}>
            <div className="text-[13px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
              真题语境检验：{passage.checkQuestion.stem}
            </div>
            <div className="flex flex-col gap-1.5">
              {passage.checkQuestion.options.map((opt, i) => {
                const picked = selectedOption === i;
                const isCorrect = i === passage.checkQuestion!.correctIndex;
                const answered = selectedOption !== null;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedOption(i)}
                    className="rounded-[10px] px-3.5 py-2 text-left text-[13px] transition-colors"
                    style={
                      answered && isCorrect
                        ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                        : picked && !isCorrect
                        ? { background: 'rgba(255, 59, 48, 0.1)', color: 'var(--kf-accent-red)' }
                        : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                    }
                  >
                    {String.fromCharCode(65 + i)}. {opt}
                  </button>
                );
              })}
            </div>
            {selectedOption !== null && passage.checkQuestion.explanation && (
              <div className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                {passage.checkQuestion.explanation}
              </div>
            )}
          </div>
        )}

        {/* Complete & Log English-1 Reading Minutes */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex flex-wrap gap-1.5">
            {passage.targetWords.map((tw) => (
              <button
                key={tw.word}
                type="button"
                onClick={() =>
                  handleWordClick(tw.word, passage.paragraphs.join(' '), tw, null)
                }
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
            onClick={() => completeVocabPassage(passage)}
            className="flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium text-white"
            style={{ background: 'var(--kf-accent-blue)' }}
          >
            <Check className="h-3.5 w-3.5" />
            <span>{isDone ? '再读打卡' : `读完打卡 (+${passage.estimatedMinutes}m)`}</span>
          </motion.button>
        </div>
      </article>
    </div>
  );
}
