import { motion } from 'framer-motion';
import { IOS_SPRING } from '../lib/motion';

interface ThreeRingsProps {
  outerMath1: number; // 0..1
  middleMech841: number; // 0..1
  innerEnglish1: number; // 0..1
  size?: number;
}

/**
 * Unified Apple Cool-Blue Tonal Three-Ring Dial (1:1 Figma 18:198 / 18:366)
 * Outer: Math 1 (--kf-ring-outer)
 * Middle: 841 Mech (--kf-ring-middle)
 * Inner: English 1 (--kf-ring-inner)
 */
export function ThreeRings({
  outerMath1,
  middleMech841,
  innerEnglish1,
  size = 144
}: ThreeRingsProps) {
  const cx = 72;
  const cy = 72;
  const strokeWidth = 8.5;

  const rings = [
    { r: 62, pct: Math.max(0, Math.min(1, outerMath1)), color: 'var(--kf-ring-outer)' },
    { r: 48.5, pct: Math.max(0, Math.min(1, middleMech841)), color: 'var(--kf-ring-middle)' },
    { r: 35, pct: Math.max(0, Math.min(1, innerEnglish1)), color: 'var(--kf-ring-inner)' }
  ];

  const overallPct = Math.round(((outerMath1 + middleMech841 + innerEnglish1) / 3) * 100);

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={`三环总进度 ${overallPct}%`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 144 144"
        fill="none"
        className="-rotate-90"
      >
        {rings.map((ring, idx) => {
          const circumference = 2 * Math.PI * ring.r;
          const dashOffset = circumference * (1 - ring.pct);
          return (
            <g key={idx}>
              <circle
                cx={cx}
                cy={cy}
                r={ring.r}
                stroke="var(--kf-ring-track)"
                strokeWidth={strokeWidth}
              />
              <motion.circle
                cx={cx}
                cy={cy}
                r={ring.r}
                stroke={ring.color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ ...IOS_SPRING, stiffness: 220, damping: 28 }}
              />
            </g>
          );
        })}
      </svg>
      <span
        className="kf-tabular absolute font-medium tracking-tight"
        style={{ fontSize: 18, color: 'var(--kf-text-primary)' }}
      >
        {overallPct}%
      </span>
    </div>
  );
}
