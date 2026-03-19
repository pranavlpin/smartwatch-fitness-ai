'use client';

import { useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar, Dumbbell, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { usePlan, useAdherence } from '@/hooks/use-plan';
import type { PlanDay } from '@/types/plan';

export default function PlanPage(): React.ReactElement {
  const { plan, isLoading, generate } = usePlan();
  const { data: adherence, isLoading: adherenceLoading } = useAdherence();
  const [goal, setGoal] = useState('');
  const [duration, setDuration] = useState('28');
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async (): Promise<void> => {
    setGenerating(true);
    await generate({ goal, durationDays: Number(duration) });
    setGenerating(false);
  };

  if (isLoading) return <div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-48" />)}</div>;

  if (!plan) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader><CardTitle>Generate Your Fitness Plan</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Fitness Goal</Label>
            <Input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="e.g., Build muscle, Run a 5K" />
          </div>
          <div className="space-y-2">
            <Label>Duration</Label>
            <Select value={duration} onValueChange={setDuration}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="7">7 days</SelectItem>
                <SelectItem value="14">14 days</SelectItem>
                <SelectItem value="28">28 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleGenerate} disabled={generating || !goal} className="w-full">
            {generating ? 'Generating with AI...' : 'Generate Plan'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Tabs defaultValue="plan">
      <TabsList>
        <TabsTrigger value="plan" className="gap-2"><Calendar className="h-4 w-4" /> My Plan</TabsTrigger>
        <TabsTrigger value="adherence" className="gap-2"><CheckCircle className="h-4 w-4" /> Adherence</TabsTrigger>
      </TabsList>

      <TabsContent value="plan" className="mt-4 space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{plan.planName}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {new Date(plan.startDate).toLocaleDateString()} — {new Date(plan.endDate).toLocaleDateString()}
            </p>
          </CardHeader>
        </Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {plan.planDays.map((day: PlanDay) => (
            <Card key={day.id} className={day.planWorkouts.length === 0 ? 'opacity-60' : ''}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <p className="font-medium">{new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                  {day.completion && (
                    <Badge variant={day.completion.stepGoalMet && day.completion.workoutGoalMet ? 'default' : 'secondary'}>
                      {day.completion.stepGoalMet && day.completion.workoutGoalMet ? 'Complete' : 'Partial'}
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{day.stepTarget.toLocaleString()} steps | {day.sleepTargetHours}h sleep</p>
                {day.planWorkouts.length > 0 ? (
                  <div className="mt-2 space-y-1">
                    {day.planWorkouts.map((w) => (
                      <div key={w.id} className="flex items-center gap-2 text-sm">
                        <Dumbbell className="h-3 w-3" />
                        <span>{w.workoutType?.name ?? 'Workout'}</span>
                        <span className="text-muted-foreground">{w.durationMinutes}min</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">Rest day</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </TabsContent>

      <TabsContent value="adherence" className="mt-4 space-y-4">
        {adherenceLoading ? (
          <Skeleton className="h-64" />
        ) : adherence ? (
          <>
            {/* Adherence Ring */}
            <Card>
              <CardContent className="flex flex-col items-center p-6">
                <div className="relative h-40 w-40">
                  <svg width={160} height={160} className="-rotate-90">
                    <circle cx={80} cy={80} r={65} fill="none" stroke="currentColor" strokeWidth={12} className="text-muted" />
                    <circle cx={80} cy={80} r={65} fill="none" stroke="currentColor" strokeWidth={12}
                      strokeDasharray={2 * Math.PI * 65}
                      strokeDashoffset={2 * Math.PI * 65 * (1 - adherence.overallPlanAdherence / 100)}
                      strokeLinecap="round"
                      className={adherence.overallPlanAdherence >= 80 ? 'text-green-500' : adherence.overallPlanAdherence >= 60 ? 'text-yellow-500' : 'text-red-500'}
                      style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold">{adherence.overallPlanAdherence}%</span>
                    <span className="text-xs text-muted-foreground">Plan Adherence</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Adherence Breakdown */}
            <Card>
              <CardHeader><CardTitle>Metric Breakdown</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {(() => {
                  const scores = adherence.dailyScores;
                  const avg = (key: 'stepAdherence' | 'sleepAdherence' | 'calorieAdherence' | 'workoutAdherence'): number =>
                    scores.length > 0 ? Math.round(scores.reduce((s, d) => s + d[key], 0) / scores.length) : 0;
                  return [
                    { label: 'Steps', value: avg('stepAdherence') },
                    { label: 'Sleep', value: avg('sleepAdherence') },
                    { label: 'Calories', value: avg('calorieAdherence') },
                    { label: 'Workouts', value: avg('workoutAdherence') },
                  ].map((m) => (
                    <div key={m.label} className="flex items-center gap-3">
                      <span className="w-20 text-sm">{m.label}</span>
                      <Progress value={m.value} className="flex-1" />
                      <span className="w-10 text-right text-sm font-medium">{m.value}%</span>
                    </div>
                  ));
                })()}
              </CardContent>
            </Card>

            {/* Deviation Alerts */}
            {adherence.dailyScores.some((s) => s.deviations.length > 0) && (
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5" /> Deviation Alerts</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {adherence.dailyScores.flatMap((s) => s.deviations).slice(0, 5).map((d, i) => (
                    <div key={i} className={`flex items-start gap-3 rounded-lg border p-3 ${d.severity === 'HIGH' ? 'border-red-300 dark:border-red-800' : d.severity === 'MEDIUM' ? 'border-yellow-300 dark:border-yellow-800' : 'border-blue-300 dark:border-blue-800'}`}>
                      {d.severity === 'HIGH' ? <AlertTriangle className="h-4 w-4 text-red-500" /> : <Info className="h-4 w-4 text-yellow-500" />}
                      <div>
                        <p className="text-sm font-medium">{d.type.replace(/_/g, ' ')}</p>
                        <p className="text-xs text-muted-foreground">{d.message}</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Pending Adjustments */}
            {adherence.pendingAdjustments.length > 0 && (
              <Card>
                <CardHeader><CardTitle>AI Plan Adjustment Suggestions</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {adherence.pendingAdjustments.map((adj) => (
                    <div key={adj.id} className="rounded-lg border p-4">
                      <p className="text-sm">{adj.adjustmentReason}</p>
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" onClick={() => void usePlan}>Accept</Button>
                        <Button size="sm" variant="outline">Dismiss</Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        ) : (
          <Card>
            <CardContent className="p-6 text-center text-muted-foreground">No adherence data available yet</CardContent>
          </Card>
        )}
      </TabsContent>
    </Tabs>
  );
}
