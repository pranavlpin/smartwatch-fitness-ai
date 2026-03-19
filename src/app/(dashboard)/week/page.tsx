'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useWeekDashboard } from '@/hooks/use-dashboard';
import { BarChart, Bar, LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function WeekPage(): React.ReactElement {
  const { data, isLoading } = useWeekDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  const chartData = (data?.dailyAggregates ?? []).map((d) => ({
    day: new Date(d.date).toLocaleDateString('en-US', { weekday: 'short' }),
    steps: d.totalSteps,
    avgHr: d.avgHr,
    maxHr: d.maxHr,
    minHr: d.minHr,
    sleep: d.sleepHours,
    calories: d.calories,
  }));

  const totals = data?.thisWeekTotals;
  const deltas = data?.deltas;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total Steps', value: totals?.totalSteps?.toLocaleString() ?? '0', delta: deltas?.steps },
          { label: 'Total Calories', value: Math.round(totals?.totalCalories ?? 0).toLocaleString(), delta: deltas?.calories },
          { label: 'Avg Sleep', value: `${(totals?.avgSleepHours ?? 0).toFixed(1)}h`, delta: deltas?.sleep },
          { label: 'Avg Active', value: `${Math.round(totals?.avgActiveMinutes ?? 0)}min`, delta: null },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="text-2xl font-bold">{stat.value}</p>
              {stat.delta !== null && stat.delta !== undefined && (
                <p className={`text-xs ${stat.delta > 0 ? 'text-green-500' : stat.delta < 0 ? 'text-red-500' : 'text-muted-foreground'}`}>
                  {stat.delta > 0 ? '+' : ''}{stat.delta}% vs last week
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Daily Steps</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="day" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip />
                <Bar dataKey="steps" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Heart Rate Trends</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="day" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip />
                <Line type="monotone" dataKey="avgHr" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="maxHr" stroke="hsl(var(--destructive))" strokeWidth={1} strokeDasharray="3 3" dot={false} />
                <Line type="monotone" dataKey="minHr" stroke="hsl(var(--muted-foreground))" strokeWidth={1} strokeDasharray="3 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Sleep Duration</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="day" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip />
                <Area type="monotone" dataKey="sleep" fill="hsl(270, 70%, 60%)" fillOpacity={0.3} stroke="hsl(270, 70%, 60%)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
