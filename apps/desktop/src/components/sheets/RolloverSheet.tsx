import { motion } from 'framer-motion';
import { useKyanStore } from '../../store/useKyanStore';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

export function RolloverSheet() {
  const { activeSheet, closeSheet, openSheet, selectedDate, applyRollover } = useKyanStore();

  return (
    <BottomSheet
      open={activeSheet === 'rollover'}
      title="动态防雪崩顺延"
      subtitle={`针对 ${selectedDate} 未完成的核心必做任务选择重排策略`}
      onClose={closeSheet}
    >
      <div className="flex flex-col gap-3">
        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={() => applyRollover(selectedDate, 'defer_next_day')}
          className="kf-surface-card flex flex-col gap-1 p-4 text-left hover:border-[var(--kf-accent-blue)]"
        >
          <div className="text-[14px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
            顺延至明天（自动压缩明日弹性任务）
          </div>
          <div className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
            适合短期临时耽搁：将未完成核心项移入明日顶部，同时自动隐藏明日弹性缓冲题防止超载。
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={() => applyRollover(selectedDate, 'spread_phase')}
          className="kf-surface-card flex flex-col gap-1 p-4 text-left hover:border-[var(--kf-accent-blue)]"
        >
          <div className="text-[14px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
            均匀分摊到本阶段剩余常规天数
          </div>
          <div className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
            适合连续多日落后：自动跳过期末周/满课降载日，将欠账按 30–40 分钟切片平摊到后续常规日。
          </div>
        </motion.button>
        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={() => openSheet('shelve')}
          className="kf-surface-card flex flex-col gap-1 p-4 text-left hover:border-[var(--kf-accent-blue)]"
        >
          <div className="text-[14px] font-medium" style={{ color: 'var(--kf-accent-blue)' }}>
            最近几天没空 · 先搁置休战，到期从新日期全盘重排 →
          </div>
          <div className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
            不堆欠账、不记红标：设置搁置天数或回归日，系统自动按剩余考期重新均匀编排全部章节。
          </div>
        </motion.button>
      </div>
    </BottomSheet>
  );
}
