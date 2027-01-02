import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, SkipForward, Check, RotateCcw } from 'lucide-react';
import { EXAM_PACER_PRESETS, type ExamPacerPreset } from '@scheduler';
import { useKyanStore } from '../../store/useKyanStore';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function ExamPacerSheet() {
  const { activeSheet, closeSheet, selectedDate, addMockExamLog } = useKyanStore();
  const open = activeSheet === 'pacer';

  const [presetId, setPresetId] = useState<string>(EXAM_PACER_PRESETS[0].id);
  const preset: ExamPacerPreset = useMemo(
    () => EXAM_PACER_PRESETS.find((p) => p.id === presetId) ?? EXAM_PACER_PRESETS[0],
    [presetId]
  );

  const [running, setRunning] = useState(false);
  const [segIdx, setSegIdx] = useState(0);
  const [segElapsedSec, setSegElapsedSec] = useState(0);
  const [overtimeSec, setOvertimeSec] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const [score, setScore] = useState('');
  const [weakNote, setWeakNote] = useState('');

  const currentSeg = preset.segments[segIdx] ?? preset.segments[0];
  const segBudgetSec = currentSeg.minutes * 60;
  const segRemaining = segBudgetSec - segElapsedSec;

  useEffect(() => {
    if (!running || !open) return;
    const id = window.setInterval(() => {
      setSegElapsedSec((prev) => {
        const next = prev + 1;
        if (next > segBudgetSec) {
          setOvertimeSec((ot) => ot + 1);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, open, segBudgetSec]);

  const resetAll = (nextId?: string) => {
    if (nextId) setPresetId(nextId);
    setRunning(false);
    setSegIdx(0);
    setSegElapsedSec(0);
    setOvertimeSec(0);
    setFinishing(false);
    setScore('');
    setWeakNote('');
  };

  const advanceSegment = () => {
    if (segIdx < preset.segments.length - 1) {
      setSegIdx((i) => i + 1);
      setSegElapsedSec(0);
    } else {
      setRunning(false);
      setFinishing(true);
    }
  };

  const saveScore = () => {
    const parsedScore = Math.max(0, Math.min(preset.totalScore, Number(score) || 0));
    addMockExamLog({
      date: selectedDate,
      presetId: preset.id,
      subject: preset.subject,
      title: preset.shortTitle,
      score: parsedScore,
      totalScore: preset.totalScore,
      overtimeMinutes: Math.round(overtimeSec / 60),
      weakNote: weakNote.trim()
    });
    resetAll();
  };

  return (
    <BottomSheet open={open} title="考场配速模考" onClose={closeSheet}>
      <div className="flex flex-col gap-3.5">
        {/* Preset Selector */}
        <div className="grid grid-cols-2 gap-1.5">
          {EXAM_PACER_PRESETS.map((p) => {
            const active = p.id === preset.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => resetAll(p.id)}
                className="rounded-[10px] px-3 py-2 text-left text-[12px] transition-colors"
                style={
                  active
                    ? {
                        background: 'rgba(0, 122, 255, 0.12)',
                        color: 'var(--kf-accent-blue)',
                        fontWeight: 500
                      }
                    : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                }
              >
                <div className="truncate">{p.shortTitle}</div>
                <div className="kf-tabular text-[11px] opacity-75">
                  {p.totalMinutes}m · {p.totalScore} 分
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Segment Clock */}
        <div className="kf-surface-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
              {segIdx + 1}/{preset.segments.length} · {currentSeg.label}
            </span>
            <span
              className="kf-tabular text-[12px]"
              style={{
                color: segRemaining < 0 ? 'var(--kf-accent-red)' : 'var(--kf-text-tertiary)'
              }}
            >
              {segRemaining < 0
                ? `超时 +${fmtClock(-segRemaining)}`
                : `预算 ${currentSeg.minutes}m`}
            </span>
          </div>

          <div
            className="kf-tabular text-center font-light tracking-[-0.03em]"
            style={{
              fontSize: 42,
              lineHeight: '46px',
              color: segRemaining < 0 ? 'var(--kf-accent-red)' : 'var(--kf-text-primary)'
            }}
          >
            {segRemaining >= 0 ? fmtClock(segRemaining) : `-${fmtClock(-segRemaining)}`}
          </div>

          <div className="text-center text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
            {currentSeg.tip}
          </div>

          {/* Segment Progress Strip */}
          <div className="flex gap-1 pt-1">
            {preset.segments.map((seg, i) => {
              const pct =
                i < segIdx
                  ? 100
                  : i === segIdx
                  ? Math.min(100, (segElapsedSec / Math.max(1, seg.minutes * 60)) * 100)
                  : 0;
              return (
                <div
                  key={seg.id}
                  className="h-1.5 overflow-hidden rounded-full"
                  style={{
                    flex: seg.minutes,
                    background: 'var(--kf-fill-control)'
                  }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      background:
                        i === segIdx && segRemaining < 0
                          ? 'var(--kf-accent-red)'
                          : 'var(--kf-accent-blue)'
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Score Settlement Form or Live Controls */}
        {finishing ? (
          <div className="kf-surface-card flex flex-col gap-2.5 p-4">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={score}
                onChange={(e) => setScore(e.target.value)}
                placeholder={`实得分数 / ${preset.totalScore}`}
                className="kf-tabular rounded-[10px] px-3 py-2 text-[13px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
              <div
                className="kf-tabular flex items-center justify-center rounded-[10px] px-3 py-2 text-[12px]"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
              >
                累计超时 {Math.round(overtimeSec / 60)}m
              </div>
            </div>
            <input
              value={weakNote}
              onChange={(e) => setWeakNote(e.target.value)}
              placeholder="失分薄弱章节（如：曲面积分、复合轮系）"
              className="rounded-[10px] px-3 py-2 text-[13px] outline-none"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
            />
            <motion.button
              type="button"
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={saveScore}
              className="flex items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-[13px] font-medium text-white"
              style={{ background: 'var(--kf-accent-blue)' }}
            >
              <Check className="h-4 w-4" />
              <span>归档成绩并同步热力图</span>
            </motion.button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <motion.button
              type="button"
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={() => setRunning((r) => !r)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-[14px] font-medium text-white"
              style={{ background: 'var(--kf-accent-blue)' }}
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
              <span>{running ? '暂停' : segElapsedSec > 0 ? '继续' : '开始配速'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={advanceSegment}
              className="flex items-center gap-1 rounded-[12px] px-3.5 py-2.5 text-[13px]"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>{segIdx < preset.segments.length - 1 ? '下一段' : '交卷'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={() => resetAll()}
              aria-label="重置"
              className="flex h-10 w-10 items-center justify-center rounded-[12px]"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
