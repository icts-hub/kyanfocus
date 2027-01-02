import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, RotateCcw, Scissors, BookMarked, Lock, Unlock } from 'lucide-react';
import {
  ERROR_CAUSE_OPTIONS,
  match841Checklist,
  type ErrorCause,
  type SubjectCode
} from '@scheduler';
import { useKyanStore } from '../../store/useKyanStore';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function StuckTimerSheet() {
  const { activeSheet, closeSheet, openSnipCapture, addMistakeCard, getSubjectNames } = useKyanStore();
  const open = activeSheet === 'stuck';
  const subjectNames = getSubjectNames();

  const [mode, setMode] = useState<'stuck_15m' | 'blind_6m'>('stuck_15m');
  const [subject, setSubject] = useState<SubjectCode>('math1');
  const [problemRef, setProblemRef] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [running, setRunning] = useState(false);
  const [errorCause, setErrorCause] = useState<ErrorCause>('思路断层');
  const [note, setNote] = useState('');

  const limitSec = mode === 'stuck_15m' ? 15 * 60 : 6 * 60;
  const remainingSec = Math.max(0, limitSec - elapsedSec);
  const hintUnlocked = mode === 'stuck_15m' && elapsedSec >= 5 * 60;
  const hardStopped = elapsedSec >= limitSec;

  const checklist841 = useMemo(
    () => (subject === 'mech841' ? match841Checklist(problemRef || note) : null),
    [subject, problemRef, note]
  );

  useEffect(() => {
    if (!running || !open) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= limitSec) {
          setRunning(false);
          return limitSec;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, open, limitSec]);

  const switchMode = (next: 'stuck_15m' | 'blind_6m') => {
    setMode(next);
    setRunning(false);
    setElapsedSec(0);
  };

  const handleArchiveStuck = () => {
    addMistakeCard({
      subject,
      bookRef: problemRef.trim() || (mode === 'blind_6m' ? '白纸 6 分钟盲做重测' : '15 分钟止损攻坚题'),
      pageNo: null,
      questionNo: null,
      imageDataUrl: null,
      coreInsight: note.trim() || `${errorCause}（单题耗时 ${Math.round(elapsedSec / 60)}m）`,
      errorCause,
      errorTags: [errorCause],
      masteryLevel: 'forgot'
    });
    setRunning(false);
    setElapsedSec(0);
    setProblemRef('');
    setNote('');
  };

  const stageLabel =
    mode === 'blind_6m'
      ? hardStopped
        ? '6m 盲做结束'
        : '白纸闭卷盲做'
      : hardStopped
      ? '15m 硬止损 · 立刻收卡'
      : elapsedSec >= 12 * 60
      ? '最后 3m · 写通核心式'
      : hintUnlocked
      ? '5–12m · 已解锁第一步提示'
      : '0–5m · 独立拆解（锁定提示）';

  return (
    <BottomSheet open={open} title="单题防死磕 · 盲做计分" onClose={closeSheet}>
      <div className="flex flex-col gap-3.5">
        {/* Mode Segmented */}
        <div
          className="grid grid-cols-2 rounded-[10px] p-0.5"
          style={{ background: 'var(--kf-fill-control)' }}
        >
          {(
            [
              ['stuck_15m', '15m 三段防死磕'],
              ['blind_6m', '6m 白纸盲做']
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => switchMode(k)}
              className="rounded-[8px] py-1.5 text-[12px]"
              style={{
                background: mode === k ? 'var(--kf-bg-card)' : 'transparent',
                color: mode === k ? 'var(--kf-text-primary)' : 'var(--kf-text-secondary)',
                fontWeight: mode === k ? 500 : 400
              }}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Subject + Ref */}
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-5 grid grid-cols-2 gap-1">
            {(['math1', 'mech841'] as SubjectCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setSubject(code)}
                className="truncate rounded-[10px] px-2 py-2 text-[12px]"
                style={
                  subject === code
                    ? {
                        background: 'rgba(0, 122, 255, 0.12)',
                        color: 'var(--kf-accent-blue)',
                        fontWeight: 500
                      }
                    : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                }
              >
                {code === 'math1' ? subjectNames.math1 : '841'}
              </button>
            ))}
          </div>
          <input
            value={problemRef}
            onChange={(e) => setProblemRef(e.target.value)}
            placeholder="题号 / 章节（如：轮系 11-4）"
            className="col-span-7 rounded-[10px] px-3 py-2 text-[13px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />
        </div>

        {/* Countdown Card */}
        <div className="kf-surface-card flex flex-col items-center gap-2 p-4">
          <div
            className="text-[12px] font-medium"
            style={{ color: hardStopped ? 'var(--kf-accent-red)' : 'var(--kf-accent-blue)' }}
          >
            {stageLabel}
          </div>
          <div
            className="kf-tabular font-light tracking-[-0.03em]"
            style={{
              fontSize: 44,
              lineHeight: '48px',
              color: hardStopped ? 'var(--kf-accent-red)' : 'var(--kf-text-primary)'
            }}
          >
            {fmtClock(remainingSec)}
          </div>

          <div className="mt-1 flex w-full items-center gap-2">
            <motion.button
              type="button"
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={() => setRunning((r) => !r)}
              disabled={hardStopped}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] py-2 text-[13px] font-medium text-white disabled:opacity-40"
              style={{ background: 'var(--kf-accent-blue)' }}
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
              <span>{running ? '暂停' : elapsedSec > 0 ? '继续' : '开始'}</span>
            </motion.button>

            {mode === 'stuck_15m' && (
              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                transition={IOS_SPRING}
                disabled={!hintUnlocked}
                onClick={() => {
                  closeSheet();
                  void openSnipCapture();
                }}
                className="flex items-center gap-1 rounded-[10px] px-3 py-2 text-[12px] disabled:opacity-45"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              >
                {hintUnlocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                <Scissors className="h-3 w-3" />
                <span>AI 第一步</span>
              </motion.button>
            )}

            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setElapsedSec(0);
              }}
              aria-label="重置"
              className="flex h-9 w-9 items-center justify-center rounded-[10px]"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 841 3-Second Pitfall Checklist when mech841 is active */}
        {checklist841 && (
          <div
            className="rounded-[12px] px-3.5 py-2.5 text-[12px]"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
          >
            <div className="mb-1 font-medium" style={{ color: 'var(--kf-text-primary)' }}>
              {checklist841.chapter} · 3 秒避坑
            </div>
            <div className="flex flex-col gap-1">
              {checklist841.checks.slice(0, 3).map((c, idx) => (
                <div key={idx} className="leading-snug">
                  · {c}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4-Category Error Cause + 1-Tap Log */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-4 gap-1.5">
            {ERROR_CAUSE_OPTIONS.map((cause) => (
              <button
                key={cause}
                type="button"
                onClick={() => setErrorCause(cause)}
                className="rounded-full py-1 text-[11px]"
                style={
                  errorCause === cause
                    ? {
                        background: 'rgba(0, 122, 255, 0.12)',
                        color: 'var(--kf-accent-blue)',
                        fontWeight: 500
                      }
                    : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                }
              >
                {cause}
              </button>
            ))}
          </div>

          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="卡壳点 / 突破口一句话"
            className="rounded-[10px] px-3 py-2 text-[13px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={handleArchiveStuck}
            className="flex items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-[13px] font-medium"
            style={{
              background: hardStopped ? 'var(--kf-accent-blue)' : 'var(--kf-fill-control)',
              color: hardStopped ? '#FFFFFF' : 'var(--kf-text-primary)'
            }}
          >
            <BookMarked className="h-3.5 w-3.5" />
            <span>收为错题（进入明日回炉）</span>
          </motion.button>
        </div>
      </div>
    </BottomSheet>
  );
}
