import { useEffect, useState } from 'react';
import type { RiskLevel, StatusColor } from '../types';

const COLOR_STROKE: Record<StatusColor, string> = {
  GREEN: '#16A34A',
  YELLOW: '#CA8A04',
  ORANGE: '#EA580C',
  RED: '#DC2626',
};

const COLOR_TEXT: Record<StatusColor, string> = {
  GREEN: 'text-emerald-600 dark:text-emerald-400',
  YELLOW: 'text-amber-600 dark:text-amber-400',
  ORANGE: 'text-orange-600 dark:text-orange-400',
  RED: 'text-red-600 dark:text-red-400',
};

export function RiskGauge({
  score,
  riskLevel,
  statusColor,
}: {
  score: number;
  riskLevel: RiskLevel;
  statusColor: StatusColor;
}) {
  const [displayScore, setDisplayScore] = useState(0);
  const clamped = Math.min(100, Math.max(0, score));
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (displayScore / 100) * circumference;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplayScore(clamped);
      return;
    }
    let frame = 0;
    const totalFrames = 24;
    const id = setInterval(() => {
      frame += 1;
      const eased = 1 - Math.pow(1 - frame / totalFrames, 3);
      setDisplayScore(Math.round(clamped * eased));
      if (frame >= totalFrames) {
        setDisplayScore(clamped);
        clearInterval(id);
      }
    }, 20);
    return () => clearInterval(id);
  }, [clamped]);

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative w-44 h-44 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160" role="img" aria-label={`Risk score ${clamped} out of 100, ${riskLevel} risk`}>
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            className="text-slate-200 dark:text-slate-800"
          />
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke={COLOR_STROKE[statusColor]}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 180ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className={`font-mono text-4xl font-bold tabular-nums ${COLOR_TEXT[statusColor]}`}>
            {displayScore}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">/ 100</span>
          <span className={`mt-1 text-xs font-bold tracking-wide ${COLOR_TEXT[statusColor]}`}>
            {riskLevel} RISK
          </span>
        </div>
      </div>
    </div>
  );
}
