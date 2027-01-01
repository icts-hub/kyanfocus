import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Hourglass, ShieldAlert, ArrowLeft } from 'lucide-react';
import { useKyanStore } from '../store/useKyanStore';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

/**
 * Full-Screen Apple Screen Time Frosted Glass Focus Blocker (1:1 Figma 15:121 Light / 15:147 Dark)
 * - Raised automatically at 30s non-whitelisted distraction (native Win32 blocks Alt+F4).
 * - Requires waiting full 30s cooldown + typing >= 15 chars abandonment reason to force exit.
 * - Forced abandonment logs to `violation_logs` and leaves an irreversible red mark.
 */
export function ScreenTimeBlocker() {
  const {
    guardSnapshot,
    activeFocus,
    resumeFromScreenTimeLock,
    allowCurrentOffenderAsStudy,
    confirmForcedAbandonFromLock
  } = useKyanStore();

  const [showAbandonForm, setShowAbandonForm] = useState(false);
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isLocked = guardSnapshot.stage === 'locked_30s';
  const cooldown = guardSnapshot.cooldownRemaining;
  const trimmedLen = reason.trim().length;
  const canConfirmAbandon = cooldown === 0 && trimmedLen >= 15;

  const handleConfirm = async () => {
    setErrorMsg(null);
    const res = await confirmForcedAbandonFromLock(reason);
    if (!res.ok) {
      setErrorMsg(res.error ?? '冷静期未结束或理由不足 15 字');
    } else {
      setReason('');
      setShowAbandonForm(false);
    }
  };

  return (
    <AnimatePresence>
      {isLocked && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center px-6"
          style={{
            background: 'var(--kf-bg-canvas)',
            backdropFilter: 'blur(32px) saturate(180%)',
            WebkitBackdropFilter: 'blur(32px) saturate(180%)'
          }}
        >
          {/* Subtle translucent frosted sheet backdrop */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 35%, rgba(0, 122, 255, 0.06), transparent 62%)'
            }}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={IOS_SPRING}
            className="relative z-10 flex w-full max-w-[460px] flex-col items-center text-center"
          >
            {/* Minimalist Apple Screen Time Hourglass Emblem */}
            <div
              className="mb-6 flex h-16 w-16 items-center justify-center rounded-[18px]"
              style={{
                background: 'var(--kf-bg-card)',
                border: '0.5px solid var(--kf-separator)',
                boxShadow: '0 8px 28px -8px rgba(0,0,0,0.10)'
              }}
            >
              <Hourglass
                className="h-8 w-8"
                strokeWidth={1.5}
                style={{ color: 'var(--kf-text-primary)' }}
              />
            </div>

            <h1
              className="text-[28px] font-semibold tracking-[-0.025em]"
              style={{ color: 'var(--kf-text-primary)' }}
            >
              专注限额已触发
            </h1>

            <p
              className="mt-2.5 max-w-[380px] text-[14px] leading-relaxed"
              style={{ color: 'var(--kf-text-secondary)' }}
            >
              {activeFocus
                ? `你正在执行「${activeFocus.taskTitle}」。已检测到偏离白名单窗口超过 30 秒，常规 Alt+F4 已锁定。`
                : '专注监督锁已激活。请关闭无关窗口，回到西电机电 2028 备考节奏。'}
            </p>

            {/* Offending Process / Window Evidence Pill */}
            {(guardSnapshot.offenderProcess || guardSnapshot.offenderTitle) && (
              <div
                className="mt-5 flex max-w-full items-center gap-2 rounded-full px-4 py-1.5 text-[12px]"
                style={{
                  background: 'var(--kf-fill-control)',
                  color: 'var(--kf-text-secondary)'
                }}
              >
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--kf-accent-amber)' }} />
                <span className="truncate">
                  拦截来源：{guardSnapshot.offenderProcess || '非白名单窗口'}
                  {guardSnapshot.offenderTitle ? ` · ${guardSnapshot.offenderTitle}` : ''}
                </span>
              </div>
            )}

            {/* Primary Dignified Return CTA */}
            <motion.button
              type="button"
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={() => {
                setShowAbandonForm(false);
                setReason('');
                setErrorMsg(null);
                void resumeFromScreenTimeLock();
              }}
              className="mt-8 flex w-full max-w-[300px] items-center justify-center gap-2 rounded-full py-3 text-[15px] font-medium text-white"
              style={{ background: 'var(--kf-accent-blue)' }}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>回到学习（关闭摸鱼窗口）</span>
            </motion.button>

            {/* 1-Click False-Positive Escape Hatch for Online Lectures / Study Tools */}
            <motion.button
              type="button"
              whileTap={TAP_FEEDBACK}
              transition={IOS_SPRING}
              onClick={() => {
                setShowAbandonForm(false);
                setReason('');
                setErrorMsg(null);
                void allowCurrentOffenderAsStudy();
              }}
              className="mt-2.5 flex w-full max-w-[300px] items-center justify-center rounded-full py-2.5 text-[13px] font-medium"
              style={{
                background: 'var(--kf-fill-control)',
                color: 'var(--kf-text-primary)'
              }}
            >
              这是网课 / 学习窗口，立即放行（不记红标）
            </motion.button>

            {/* Anti-Cheat 30s Cooldown & >=15-char Reason Abandonment Drawer */}
            {!showAbandonForm ? (
              <button
                type="button"
                onClick={() => setShowAbandonForm(true)}
                className="mt-5 text-[13px] transition-opacity hover:opacity-100"
                style={{ color: 'var(--kf-text-tertiary)' }}
              >
                输入放弃理由（需等待 {cooldown > 0 ? `${cooldown} 秒` : '30 秒'}冷静期）
              </button>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={IOS_SPRING}
                className="kf-surface-card mt-6 flex w-full flex-col gap-3 p-5 text-left"
              >
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                    强行放弃将存档至违规记录并留下不可删除红标
                  </span>
                  <span
                    className="kf-tabular font-semibold"
                    style={{
                      color: cooldown > 0 ? 'var(--kf-accent-amber)' : 'var(--kf-accent-red)'
                    }}
                  >
                    {cooldown > 0 ? `冷静期 ${String(cooldown).padStart(2, '0')}s` : '冷静期已满'}
                  </span>
                </div>

                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="请如实手打至少 15 字的放弃理由（例如：临时收到导师通知须立刻前往实验室处理器材）…"
                  className="w-full resize-none rounded-[12px] px-3.5 py-2.5 text-[13px] outline-none"
                  style={{
                    background: 'var(--kf-fill-control)',
                    color: 'var(--kf-text-primary)'
                  }}
                />

                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className="kf-tabular"
                    style={{
                      color: trimmedLen >= 15 ? 'var(--kf-text-secondary)' : 'var(--kf-text-tertiary)'
                    }}
                  >
                    已输入 {trimmedLen} / 15 字
                  </span>
                  {errorMsg && (
                    <span style={{ color: 'var(--kf-accent-red)' }}>{errorMsg}</span>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAbandonForm(false)}
                    className="flex-1 rounded-[10px] py-2 text-[13px]"
                    style={{
                      background: 'var(--kf-fill-control)',
                      color: 'var(--kf-text-secondary)'
                    }}
                  >
                    取消，继续学习
                  </button>
                  <motion.button
                    type="button"
                    whileTap={canConfirmAbandon ? TAP_FEEDBACK : undefined}
                    disabled={!canConfirmAbandon}
                    onClick={() => void handleConfirm()}
                    className="flex-1 rounded-[10px] py-2 text-[13px] font-medium text-white disabled:opacity-40"
                    style={{ background: 'var(--kf-accent-red)' }}
                  >
                    {cooldown > 0 ? `等待冷静 (${cooldown}s)` : '确认放弃并记红标'}
                  </motion.button>
                </div>
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
