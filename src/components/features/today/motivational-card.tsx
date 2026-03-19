'use client';

import { Trophy, Heart, Zap, Coffee } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export interface MotivationalCardProps {
  readonly message: string | null;
  readonly messageType: 'celebration' | 'encouragement' | 'gentle_nudge' | 'rest_reminder' | null;
  readonly adherenceScore: number | null;
}

const TYPE_CONFIG = {
  celebration: {
    icon: Trophy,
    bg: 'bg-green-50 dark:bg-green-950/30',
    border: 'border-green-200 dark:border-green-800',
    iconColor: 'text-green-600',
    label: 'Great job!',
  },
  encouragement: {
    icon: Zap,
    bg: 'bg-blue-50 dark:bg-blue-950/30',
    border: 'border-blue-200 dark:border-blue-800',
    iconColor: 'text-blue-600',
    label: 'Keep going!',
  },
  gentle_nudge: {
    icon: Heart,
    bg: 'bg-amber-50 dark:bg-amber-950/30',
    border: 'border-amber-200 dark:border-amber-800',
    iconColor: 'text-amber-600',
    label: 'You got this!',
  },
  rest_reminder: {
    icon: Coffee,
    bg: 'bg-purple-50 dark:bg-purple-950/30',
    border: 'border-purple-200 dark:border-purple-800',
    iconColor: 'text-purple-600',
    label: 'Rest day',
  },
};

export function MotivationalCard({ message, messageType, adherenceScore }: MotivationalCardProps): React.ReactElement | null {
  if (!message || !messageType) return null;

  const config = TYPE_CONFIG[messageType];
  const Icon = config.icon;

  return (
    <Card className={`${config.bg} ${config.border} border`}>
      <CardContent className="flex items-start gap-3 pt-4">
        <div className={`mt-0.5 rounded-full bg-white p-2 shadow-sm dark:bg-gray-800 ${config.iconColor}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-semibold">{config.label}</span>
            {adherenceScore !== null && (
              <span className="text-xs text-muted-foreground">
                {adherenceScore}% adherence today
              </span>
            )}
          </div>
          <p className="text-sm leading-relaxed">{message}</p>
        </div>
      </CardContent>
    </Card>
  );
}
