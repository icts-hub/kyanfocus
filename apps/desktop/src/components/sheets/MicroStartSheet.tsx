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
      title="看起来今天有点启动困难"
      subtitle="防崩溃低阻力协议 · 先切到 10 分钟极小动作"
      onClose={store.closeSheet}
    >
      <div className="flex flex-col gap-4">
        <div className="kf-surface-card flex flex-col gap-2 p-4">
          <div className="text-[12px] font-medium" style={{ color: 'var(--kf-accent-blue)' }}>
            10 分钟微启动 · 零心理负担
          </div>
          <p className="text-[13px] leading-relaxed" style={{ color: 'var(--kf-text-primary)' }}>
            {nextTask
              ? `打开「${nextTask.title}」，只推进前 10 分钟的最小动作（例如只看前 2 道例题或只算 1 道自由度），满 10 分钟即可停下或自然续跑。`
              : '翻开张宇基础30讲或孙桓第9版，只用 10 分钟做 1 道基础计算题，恢复节奏即可。'}
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={handleLaunch}
          className="w-full rounded-[12px] py-2.5 text-[14px] font-medium text-white"
          style={{ background: 'var(--kf-accent-blue)' }}
        >
          开启 10 分钟微启动
        </motion.button>
      </div>
    </BottomSheet>
  );
}
