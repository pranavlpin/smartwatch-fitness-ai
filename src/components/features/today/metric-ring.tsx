'use client';

import { Card } from '@/components/ui/card';

export interface MetricRingProps {
  readonly label: string;
  readonly current: number;
  readonly target: number;
  readonly unit: string;
  readonly color: string;
  readonly icon: React.ReactNode;
  readonly size?: number;
}

export function MetricRing({ label, current, target, unit, color, icon, size = 100 }: MetricRingProps): React.ReactElement {
  const pct = target > 0 ? Math.min((current / target) * 100, 100) : 0;
  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <Card className="flex flex-col items-center p-4">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={8} className="text-muted" />
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={8} strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" className={color} style={{ transition: 'stroke-dashoffset 0.5s ease' }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {icon}
          <span className="mt-1 text-lg font-bold">{current.toLocaleString()}</span>
          <span className="text-xs text-muted-foreground">{unit}</span>
        </div>
      </div>
      <p className="mt-2 text-sm font-medium">{label}</p>
      <p className="text-xs text-muted-foreground">{Math.round(pct)}% of {target.toLocaleString()}</p>
    </Card>
  );
}
