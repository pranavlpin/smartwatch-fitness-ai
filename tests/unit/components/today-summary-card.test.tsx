import { describe, it, expect } from 'vitest';
import { render, screen } from '../../helpers/render-helper';
import { TodaySummaryCard } from '@/components/features/today/today-summary-card';
import type { DailyAggregate } from '@/types/health';
import React from 'react';

function createAggregate(overrides: Partial<DailyAggregate> = {}): DailyAggregate {
  return {
    id: 'agg-1',
    userId: 'user-1',
    date: '2025-06-15',
    totalSteps: 8500,
    avgHr: 72,
    maxHr: 145,
    minHr: 55,
    sleepHours: 7.5,
    activeMinutes: 45,
    calories: 2200,
    createdAt: '2025-06-15T00:00:00Z',
    ...overrides,
  };
}

describe('TodaySummaryCard', () => {
  it('should show "No data available" when today is null', () => {
    render(React.createElement(TodaySummaryCard, { today: null, yesterday: null }));

    expect(screen.getByText('No data available yet')).toBeInTheDocument();
  });

  it('should display the card title', () => {
    render(React.createElement(TodaySummaryCard, {
      today: createAggregate(),
      yesterday: null,
    }));

    expect(screen.getByText("Today's Summary")).toBeInTheDocument();
  });

  it('should display steps value', () => {
    render(React.createElement(TodaySummaryCard, {
      today: createAggregate({ totalSteps: 8500 }),
      yesterday: null,
    }));

    expect(screen.getByText('8,500')).toBeInTheDocument();
    expect(screen.getByText('Steps')).toBeInTheDocument();
  });

  it('should display calories value', () => {
    render(React.createElement(TodaySummaryCard, {
      today: createAggregate({ calories: 2200 }),
      yesterday: null,
    }));

    expect(screen.getByText('2200')).toBeInTheDocument();
    expect(screen.getByText('Calories')).toBeInTheDocument();
  });

  it('should display active minutes', () => {
    render(React.createElement(TodaySummaryCard, {
      today: createAggregate({ activeMinutes: 45 }),
      yesterday: null,
    }));

    expect(screen.getByText('45')).toBeInTheDocument();
    expect(screen.getByText('Active Min')).toBeInTheDocument();
  });

  it('should display avg HR when available', () => {
    render(React.createElement(TodaySummaryCard, {
      today: createAggregate({ avgHr: 72 }),
      yesterday: null,
    }));

    expect(screen.getByText('72 bpm')).toBeInTheDocument();
  });

  it('should display "--" for avg HR when null', () => {
    render(React.createElement(TodaySummaryCard, {
      today: createAggregate({ avgHr: null }),
      yesterday: null,
    }));

    expect(screen.getByText('Avg HR')).toBeInTheDocument();
    // The value should be "--"
    const hrSection = screen.getByText('Avg HR').parentElement;
    expect(hrSection?.textContent).toContain('--');
  });

  it('should show delta comparison when yesterday data exists', () => {
    render(React.createElement(TodaySummaryCard, {
      today: createAggregate({ totalSteps: 10000 }),
      yesterday: createAggregate({ totalSteps: 8000 }),
    }));

    // 25% increase in steps
    expect(screen.getByText('25%', { exact: false })).toBeInTheDocument();
  });

  it('should show "--" deltas when yesterday is null', () => {
    render(React.createElement(TodaySummaryCard, {
      today: createAggregate(),
      yesterday: null,
    }));

    // All delta indicators should show "--"
    const dashes = screen.getAllByText('--');
    expect(dashes.length).toBeGreaterThanOrEqual(1);
  });
});
