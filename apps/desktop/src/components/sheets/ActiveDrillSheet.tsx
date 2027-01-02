import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, Shuffle, Timer } from 'lucide-react';
import { match841Checklist } from '@scheduler';
import { useKyanStore } from '../../store/useKyanStore';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

export function ActiveDrillSheet() {
  const {
    activeSheet,
    closeSheet,
    activeDrillCard,
    triggerActiveDrill,
    gradeActiveDrill,
    dismissActiveDrill
  } = useKyanStore();

  const [revealed, setRevealed] = useState(false);
  const [blindRemaining, setBlindRemaining] = useState<number | null>(null);

  useEffect(() => {
    setRevealed(false);
    setBlindRemaining(null);
  }, [activeDrillCard?.id, activeSheet]);

  useEffect(() => {
    if (blindRemaining === null || blindRemaining <= 0) return;
    const id = window.setInterval(() => {
      setBlindRemaining((s) => (s && s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [blindRemaining]);

  useEffect(() => {
    if (activeSheet === 'drill' && !activeDrillCard) {
      triggerActiveDrill();
    }
  }, [activeSheet, activeDrillCard, triggerActiveDrill]);

  const card = activeDrillCard;
  const checklist841 = useMemo(
    () => (card?.subject === 'mech841' ? match841Checklist(`${card.title} ${card.answer}`) : null),
    [card]
  );

  const kindLabel =
    card?.kind === 'mistake'
      ? '错题抽背'
      : card?.kind === 'vocab'
      ? '熟词僻义'
      : card?.kind === 'feynman'
      ? '昨日费曼'
      : '公式抽背';

  return (
    <BottomSheet
      open={activeSheet === 'drill'}
      title={card ? `${kindLabel} · ${card.subjectLabel}` : '主动抽背'}
      onClose={() => {
        dismissActiveDrill();
        closeSheet();
      }}
    >
      {card && (
        <div className="flex flex-col gap-4">
          <div className="kf-surface-card flex flex-col gap-2.5 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[13px] font-semibold" style={{ color: 'var(--kf-text-primary)' }}>
                {card.title}
              </div>
              {!revealed && (
                <button
                  type="button"
                  onClick={() => setBlindRemaining(blindRemaining === null ? 360 : null)}
                  className="kf-tabular flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px]"
                  style={{
                    background:
                      blindRemaining !== null ? 'rgba(0, 122, 255, 0.12)' : 'var(--kf-fill-control)',
                    color:
                      blindRemaining !== null ? 'var(--kf-accent-blue)' : 'var(--kf-text-secondary)'
                  }}
                >
                  <Timer className="h-3 w-3" />
                  <span>
                    {blindRemaining !== null
                      ? `${String(Math.floor(blindRemaining / 60)).padStart(2, '0')}:${String(blindRemaining % 60).padStart(2, '0')}`
                      : '6m 盲做'}
                  </span>
                </button>
              )}
            </div>
            {card.imageDataUrl && (
              <img
                src={card.imageDataUrl}
                alt={card.title}
                className="max-h-[180px] w-full rounded-[10px] border border-black/10 object-contain dark:border-white/10"
              />
            )}
            <div className="text-[14px] leading-relaxed" style={{ color: 'var(--kf-text-secondary)' }}>
              {card.prompt}
            </div>
          </div>

          {checklist841 && !revealed && (
            <div
              className="rounded-[12px] px-3.5 py-2.5 text-[12px]"
              style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
            >
              <div className="mb-1 font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                {checklist841.chapter} · 避坑核对
              </div>
              {checklist841.checks.slice(0, 2).map((c, idx) => (
                <div key={idx} className="leading-snug">
                  · {c}
                </div>
              ))}
            </div>
          )}

          {revealed ? (
            <>
              <div
                className="rounded-[14px] p-4"
                style={{ background: 'rgba(0, 122, 255, 0.08)' }}
              >
                <div
                  className="text-[14px] font-semibold leading-relaxed"
                  style={{ color: 'var(--kf-accent-blue)' }}
                >
                  {card.answer}
                </div>
                {card.note && (
                  <div className="mt-2 text-[12px] leading-relaxed" style={{ color: 'var(--kf-text-secondary)' }}>
                    {card.note}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['forgot', '忘记 · 1天', false],
                    ['fuzzy', '模糊 · 3天', false],
                    ['mastered', '掌握 · 7天+', true]
                  ] as const
                ).map(([m, label, primary]) => (
                  <motion.button
                    key={m}
                    type="button"
                    whileTap={TAP_FEEDBACK}
                    transition={IOS_SPRING}
                    onClick={() => {
                      gradeActiveDrill(card.id, card.kind, m);
                      triggerActiveDrill();
                    }}
                    className="rounded-[12px] py-2.5 text-[13px] font-medium"
                    style={
                      primary
                        ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF' }
                        : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }
                    }
                  >
                    {label}
                  </motion.button>
                ))}
              </div>
            </>
          ) : (
            <div className="flex gap-2">
              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                transition={IOS_SPRING}
                onClick={() => setRevealed(true)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-[14px] font-medium text-white"
                style={{ background: 'var(--kf-accent-blue)' }}
              >
                <Eye className="h-4 w-4" />
                <span>核对答案</span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                transition={IOS_SPRING}
                onClick={() => triggerActiveDrill()}
                className="flex items-center justify-center gap-1 rounded-[12px] px-4 py-2.5 text-[13px]"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>换一题</span>
              </motion.button>
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
