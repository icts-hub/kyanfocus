import { motion } from 'framer-motion';
import { useKyanStore } from '../../store/useKyanStore';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

export function MicroStartSheet() {
  const store = useKyanStore();
  const dayPlan = store.getSelectedDayPlan();
  const nextTask = dayPlan.tasks.find((t) => t.tier === 'core' && t.status !== 'completed');

  const handleLaunch = () => {
    store.startFocus({
      taskId: nextTask?.id ?? null,
      title: nextTask ? `微启动 · ${nextTask.title}` : '10 分钟微启动 · 保持手感',
      subject: nextTask?.subject ?? 'math1',
      minutes: 10,
      mode: 'micro_start_10m'
    });
  };

  return (
    <BottomSheet
      open={store.activeSheet === 'microStart'}
      title="10 分钟微启动"
      onClose={store.closeSheet}
    >
      <div className="flex flex-col gap-4">
        <div className="kf-surface-card p-4 text-[13px]" style={{ color: 'var(--kf-text-primary)' }}>
          {nextTask ? nextTask.title : '10 分钟微启动'}
        </div>

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={handleLaunch}
          className="w-full rounded-[12px] py-2.5 text-[14px] font-medium text-white"
          style={{ background: 'var(--kf-accent-blue)' }}
        >
          开始 10 分钟
        </motion.button>
      </div>
    </BottomSheet>
  );
}
