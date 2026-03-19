'use client';

import { Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import type { AiDailySummary } from '@/types/health';

export interface AIInsightCardProps {
  readonly summary: AiDailySummary | null;
}

export function AIInsightCard({ summary }: AIInsightCardProps): React.ReactElement {
  if (!summary) {
    return (
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5" /> AI Insights</CardTitle></CardHeader>
        <CardContent><p className="text-muted-foreground">No AI insights available yet</p></CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5" /> AI Insights</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Recovery</p>
            <Progress value={summary.recoveryScore ?? 0} className="mt-1" />
            <p className="mt-1 text-sm font-medium">{summary.recoveryScore ?? 0}%</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Fatigue</p>
            <Progress value={summary.fatigueScore ?? 0} className="mt-1" />
            <p className="mt-1 text-sm font-medium">{summary.fatigueScore ?? 0}%</p>
          </div>
        </div>
        <p className="text-sm">{summary.aiSummary}</p>
        {summary.recommendations && summary.recommendations.length > 0 && (
          <ul className="list-disc pl-4 text-sm text-muted-foreground">
            {summary.recommendations.map((rec, i) => <li key={i}>{rec}</li>)}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
