import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, Shuffle } from 'lucide-react';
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

  useEffect(() => {
    setRevealed(false);
  }, [activeDrillCard?.id, activeSheet]);

  useEffect(() => {
    if (activeSheet === 'drill' && !activeDrillCard) {
      triggerActiveDrill();
    }
  }, [activeSheet, activeDrillCard, triggerActiveDrill]);

  const card = activeDrillCard;

  return (
    <BottomSheet
      open={activeSheet === 'drill'}
      title={card ? `${card.kind === 'mistake' ? '错题抽背' : '公式抽背'} · ${card.subjectLabel}` : '主动抽背'}
      onClose={() => {
        dismissActiveDrill();
        closeSheet();
      }}
    >
      {card && (
        <div className="flex flex-col gap-4">
          <div className="kf-surface-card flex flex-col gap-2.5 p-4">
            <div className="text-[13px] font-semibold" style={{ color: 'var(--kf-text-primary)' }}>
              {card.title}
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
