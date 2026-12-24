import { useEffect, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { SHEET_SPRING, TAP_FEEDBACK } from '../../lib/motion';

interface BottomSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

export function BottomSheet({
  open,
  title,
  subtitle,
  onClose,
  children
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onMouseDown={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/28 p-5 backdrop-blur-[8px]"
        >
          <motion.div
            initial={{ y: 48, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 36, opacity: 0, scale: 0.98 }}
            transition={SHEET_SPRING}
            onMouseDown={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] overflow-hidden rounded-[26px] px-5 pb-6 pt-2.5"
            style={{
              background: 'var(--kf-bg-canvas)',
              border: '0.5px solid var(--kf-separator)',
              boxShadow: '0 22px 54px -12px rgba(0, 0, 0, 0.28)'
            }}
          >
            {/* Official iOS 26 Grabber pill */}
            <div className="mb-3 flex justify-center">
              <div
                className="h-[5px] w-9 rounded-full"
                style={{ background: 'var(--kf-text-tertiary)', opacity: 0.35 }}
              />
            </div>

            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2
                  className="text-[18px] font-bold tracking-[-0.02em]"
                  style={{ color: 'var(--kf-text-primary)' }}
                >
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-0.5 text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                onClick={onClose}
                aria-label="关闭抽屉"
                className="flex h-7 w-7 items-center justify-center rounded-full"
                style={{
                  background: 'var(--kf-fill-control)',
                  color: 'var(--kf-text-secondary)'
                }}
              >
                <X className="h-3.5 w-3.5" />
              </motion.button>
            </div>

            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
