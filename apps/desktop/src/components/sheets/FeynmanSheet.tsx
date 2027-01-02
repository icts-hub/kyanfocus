import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useKyanStore } from '../../store/useKyanStore';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

export function FeynmanSheet() {
  const { activeSheet, closeSheet, selectedDate, feynmanNotes, saveFeynmanNote } = useKyanStore();
  const open = activeSheet === 'feynman';

  const existing = feynmanNotes.find((f) => f.date === selectedDate);
  const [b1, setB1] = useState('');
  const [b2, setB2] = useState('');
  const [b3, setB3] = useState('');
  const [countdown, setCountdown] = useState(60);

  useEffect(() => {
    if (!open) return;
    setB1(existing?.bullets[0] ?? '');
    setB2(existing?.bullets[1] ?? '');
    setB3(existing?.bullets[2] ?? '');
    setCountdown(60);
    const id = window.setInterval(() => {
      setCountdown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, existing]);

  return (
    <BottomSheet open={open} title={`60 秒费曼收尾 · ${countdown}s`} onClose={closeSheet}>
      <div className="flex flex-col gap-3">
        {[
          { idx: 1, val: b1, set: setB1, ph: '1. 今天真正写通的一道核心题 / 定理' },
          { idx: 2, val: b2, set: setB2, ph: '2. 今天最隐蔽的一个踩坑点 / 易错条件' },
          { idx: 3, val: b3, set: setB3, ph: '3. 明天白纸重测必须第一时间盯紧的点' }
        ].map((item) => (
          <input
            key={item.idx}
            value={item.val}
            onChange={(e) => item.set(e.target.value)}
            placeholder={item.ph}
            className="rounded-[12px] px-3.5 py-2.5 text-[13px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />
        ))}

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={() => saveFeynmanNote([b1, b2, b3])}
          className="mt-1 flex items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-[14px] font-medium text-white"
          style={{ background: 'var(--kf-accent-blue)' }}
        >
          <Check className="h-4 w-4" />
          <span>保存 · 明早首张抽背</span>
        </motion.button>
      </div>
    </BottomSheet>
  );
}
