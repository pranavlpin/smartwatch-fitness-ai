'use client';

import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { DailyAggregate } from '@/types/health';

export interface TodaySummaryCardProps {
  readonly today: DailyAggregate | null;
  readonly yesterday: DailyAggregate | null;
}

function Delta({ current, previous, unit }: { current: number; previous: number | null; unit: string }): React.ReactElement {
  if (previous === null) return <span className="text-xs text-muted-foreground">--</span>;
  const diff = current - previous;
  const pct = previous > 0 ? Math.round((diff / previous) * 100) : 0;
  const isUp = diff > 0;

  return (
    <span className={`flex items-center gap-1 text-xs ${isUp ? 'text-green-500' : diff < 0 ? 'text-red-500' : 'text-muted-foreground'}`}>
      {isUp ? <TrendingUp className="h-3 w-3" /> : diff < 0 ? <TrendingDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
      {Math.abs(pct)}% {unit}
    </span>
  );
}

export function TodaySummaryCard({ today, yesterday }: TodaySummaryCardProps): React.ReactElement {
  if (!today) {
    return (
      <Card>
        <CardHeader><CardTitle>Today&apos;s Summary</CardTitle></CardHeader>
        <CardContent><p className="text-muted-foreground">No data available yet</p></CardContent>
      </Card>
    );
  }

  const metrics = [
    { label: 'Steps', value: today.totalSteps.toLocaleString(), prev: yesterday?.totalSteps ?? null, current: today.totalSteps },
    { label: 'Calories', value: `${Math.round(today.calories)}`, prev: yesterday?.calories ?? null, current: today.calories },
    { label: 'Active Min', value: `${Math.round(today.activeMinutes)}`, prev: yesterday?.activeMinutes ?? null, current: today.activeMinutes },
    { label: 'Avg HR', value: today.avgHr ? `${today.avgHr} bpm` : '--', prev: yesterday?.avgHr ?? null, current: today.avgHr ?? 0 },
  ];

  return (
    <Card>
      <CardHeader><CardTitle>Today&apos;s Summary</CardTitle></CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="space-y-1">
              <p className="text-sm text-muted-foreground">{m.label}</p>
              <p className="text-xl font-bold">{m.value}</p>
              <Delta current={m.current} previous={m.prev} unit="vs yesterday" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
