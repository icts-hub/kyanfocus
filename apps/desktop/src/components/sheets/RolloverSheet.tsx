import { motion } from 'framer-motion';
import { useKyanStore } from '../../store/useKyanStore';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

export function RolloverSheet() {
  const { activeSheet, closeSheet, openSheet, selectedDate, applyRollover } = useKyanStore();

  return (
    <BottomSheet
      open={activeSheet === 'rollover'}
      title="未完顺延"
      onClose={closeSheet}
    >
      <div className="flex flex-col gap-2.5">
        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={() => applyRollover(selectedDate, 'defer_next_day')}
          className="kf-surface-card p-4 text-left text-[14px] font-medium hover:border-[var(--kf-accent-blue)]"
          style={{ color: 'var(--kf-text-primary)' }}
        >
          顺延至明天
        </motion.button>

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={() => applyRollover(selectedDate, 'spread_phase')}
          className="kf-surface-card p-4 text-left text-[14px] font-medium hover:border-[var(--kf-accent-blue)]"
          style={{ color: 'var(--kf-text-primary)' }}
        >
          分摊至本阶段剩余天数
        </motion.button>

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={() => openSheet('shelve')}
          className="kf-surface-card p-4 text-left text-[14px] font-medium hover:border-[var(--kf-accent-blue)]"
          style={{ color: 'var(--kf-accent-blue)' }}
        >
          搁置并择日重排 →
        </motion.button>
      </div>
    </BottomSheet>
  );
}
