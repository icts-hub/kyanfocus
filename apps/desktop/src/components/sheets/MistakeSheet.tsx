import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ERROR_CAUSE_OPTIONS,
  match841Checklist,
  type ErrorCause,
  type MasteryLevel,
  type SubjectCode
} from '@scheduler';
import { useKyanStore } from '../../store/useKyanStore';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

const ERROR_TAG_PRESETS = ['前提条件遗漏', '虚约束漏判', '正负号反向', '积分换元', '概念混淆'];

export function MistakeSheet() {
  const { activeSheet, closeSheet, draftMistakeImage, draftMistakePrefill, addMistakeCard, getSubjectNames } =
    useKyanStore();
  const subjectNames = getSubjectNames();
  const open = activeSheet === 'mistake';

  const [subject, setSubject] = useState<SubjectCode>('math1');
  const [bookRef, setBookRef] = useState('张宇1000题 A组');
  const [pageNo, setPageNo] = useState('');
  const [questionNo, setQuestionNo] = useState('');
  const [coreInsight, setCoreInsight] = useState('');
  const [errorCause, setErrorCause] = useState<ErrorCause>('思路断层');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [mastery, setMastery] = useState<MasteryLevel>('forgot');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);

  const checklist841 = useMemo(
    () => (subject === 'mech841' ? match841Checklist(`${bookRef} ${coreInsight}`) : null),
    [subject, bookRef, coreInsight]
  );

  useEffect(() => {
    if (!open) return;
    setSubject(draftMistakePrefill?.subject ?? 'math1');
    setBookRef(draftMistakePrefill?.bookRef ?? '张宇1000题 A组');
    setPageNo(draftMistakePrefill?.pageNo ?? '');
    setQuestionNo(draftMistakePrefill?.questionNo ?? '');
    setCoreInsight(draftMistakePrefill?.coreInsight ?? '');
    setImageDataUrl(draftMistakeImage ?? null);
    setMastery('forgot');
  }, [open, draftMistakeImage, draftMistakePrefill]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = () => {
    if (!bookRef.trim()) return;
    addMistakeCard({
      subject,
      bookRef: bookRef.trim(),
      pageNo: pageNo.trim() || null,
      questionNo: questionNo.trim() || null,
      imageDataUrl,
      coreInsight: coreInsight.trim(),
      errorCause,
      errorTags: Array.from(new Set([errorCause, ...selectedTags])),
      masteryLevel: mastery
    });
  };

  return (
    <BottomSheet
      open={open}
      title="速记错题"
      onClose={closeSheet}
    >
      <div className="flex flex-col gap-3.5">
        {/* Subject Segmented Picker */}
        <div
          className="grid grid-cols-4 rounded-[10px] p-0.5"
          style={{ background: 'var(--kf-fill-control)' }}
        >
          {(
            [
              ['math1', subjectNames.math1],
              ['mech841', subjectNames.mech841],
              ['english1', subjectNames.english1],
              ['politics', subjectNames.politics]
            ] as Array<[SubjectCode, string]>
          ).map(([code, label]) => (
            <button
              key={code}
              type="button"
              onClick={() => setSubject(code)}
              className="truncate rounded-[8px] px-1 py-1.5 text-[12px]"
              style={{
                background: subject === code ? 'var(--kf-bg-card)' : 'transparent',
                color: subject === code ? 'var(--kf-text-primary)' : 'var(--kf-text-secondary)',
                fontWeight: subject === code ? 500 : 400
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Grouped Inputs Card */}
        <div className="kf-surface-card flex flex-col gap-2.5 p-3.5">
          {imageDataUrl && (
            <img
              src={imageDataUrl}
              alt="拖拽收容的题目截图"
              className="max-h-32 w-full rounded-[10px] object-cover"
              style={{ border: '0.5px solid var(--kf-separator)' }}
            />
          )}

          <div className="grid grid-cols-12 gap-2">
            <input
              value={bookRef}
              onChange={(e) => setBookRef(e.target.value)}
              placeholder="资料书名"
              className="col-span-6 rounded-[10px] px-3 py-2 text-[13px] outline-none"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
            />
            <input
              value={pageNo}
              onChange={(e) => setPageNo(e.target.value)}
              placeholder="页码"
              className="kf-tabular col-span-3 rounded-[10px] px-3 py-2 text-[13px] outline-none"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
            />
            <input
              value={questionNo}
              onChange={(e) => setQuestionNo(e.target.value)}
              placeholder="题号"
              className="kf-tabular col-span-3 rounded-[10px] px-3 py-2 text-[13px] outline-none"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
            />
          </div>

          <textarea
            rows={2}
            value={coreInsight}
            onChange={(e) => setCoreInsight(e.target.value)}
            placeholder="核心思路"
            className="resize-none rounded-[10px] px-3 py-2 text-[13px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />

          <div className="grid grid-cols-4 gap-1.5">
            {ERROR_CAUSE_OPTIONS.map((cause) => (
              <button
                key={cause}
                type="button"
                onClick={() => setErrorCause(cause)}
                className="rounded-full py-1 text-[11px]"
                style={
                  errorCause === cause
                    ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                    : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                }
              >
                {cause}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ERROR_TAG_PRESETS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className="rounded-full px-2.5 py-1 text-[11px]"
                  style={
                    active
                      ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                      : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                  }
                >
                  {tag}
                </button>
              );
            })}
          </div>

          {checklist841 && (
            <div
              className="rounded-[10px] px-3 py-2 text-[11px]"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
            >
              <div className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                {checklist841.chapter} · 易错核对
              </div>
              {checklist841.checks.slice(0, 2).map((c, idx) => (
                <div key={idx} className="mt-0.5 leading-snug">
                  · {c}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Unified Monochrome 3-Tier Mastery Feedback */}
        <div className="flex flex-col gap-2">
          <span className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
            掌握度
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['forgot', '忘记 · 1天'],
                ['fuzzy', '模糊 · 3天'],
                ['mastered', '掌握 · 7天']
              ] as Array<[MasteryLevel, string]>
            ).map(([lvl, label]) => {
              const active = mastery === lvl;
              return (
                <motion.button
                  key={lvl}
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  transition={IOS_SPRING}
                  onClick={() => setMastery(lvl)}
                  className="rounded-[12px] py-2.5 text-[13px] font-medium"
                  style={
                    active
                      ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF' }
                      : {
                          background: 'var(--kf-bg-card)',
                          color: 'var(--kf-text-primary)',
                          border: '0.5px solid var(--kf-separator)'
                        }
                  }
                >
                  {label}
                </motion.button>
              );
            })}
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={handleSubmit}
          className="mt-1 w-full rounded-[12px] py-2.5 text-[14px] font-medium text-white"
          style={{ background: 'var(--kf-accent-blue)' }}
        >
          保存错题
        </motion.button>
      </div>
    </BottomSheet>
  );
}
