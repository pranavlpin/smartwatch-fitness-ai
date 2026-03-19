import { describe, it, expect } from 'vitest';
import { render, screen } from '../../helpers/render-helper';
import { MetricRing } from '@/components/features/today/metric-ring';
import React from 'react';

describe('MetricRing', () => {
  const defaultProps = {
    label: 'Steps',
    current: 7500,
    target: 10000,
    unit: 'steps',
    color: 'text-blue-500',
    icon: React.createElement('span', { 'data-testid': 'icon' }, 'icon'),
  };

  it('should render the label', () => {
    render(React.createElement(MetricRing, defaultProps));

    expect(screen.getByText('Steps')).toBeInTheDocument();
  });

  it('should display the current value', () => {
    render(React.createElement(MetricRing, defaultProps));

    expect(screen.getByText('7,500')).toBeInTheDocument();
  });

  it('should display the unit', () => {
    render(React.createElement(MetricRing, defaultProps));

    expect(screen.getByText('steps')).toBeInTheDocument();
  });

  it('should display percentage of target', () => {
    render(React.createElement(MetricRing, defaultProps));

    // 7500 / 10000 = 75%
    expect(screen.getByText('75% of 10,000')).toBeInTheDocument();
  });

  it('should cap percentage at 100% when exceeding target', () => {
    render(React.createElement(MetricRing, {
      ...defaultProps,
      current: 15000,
      target: 10000,
    }));

    expect(screen.getByText('100% of 10,000')).toBeInTheDocument();
  });

  it('should handle 0 target gracefully (0%)', () => {
    render(React.createElement(MetricRing, {
      ...defaultProps,
      current: 500,
      target: 0,
    }));

    expect(screen.getByText('0% of 0')).toBeInTheDocument();
  });

  it('should handle 0 current', () => {
    render(React.createElement(MetricRing, {
      ...defaultProps,
      current: 0,
      target: 10000,
    }));

    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('0% of 10,000')).toBeInTheDocument();
  });

  it('should render an SVG with two circles (background + progress)', () => {
    const { container } = render(React.createElement(MetricRing, defaultProps));

    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
    const circles = svg?.querySelectorAll('circle');
    expect(circles?.length).toBe(2);
  });

  it('should use default size of 100', () => {
    const { container } = render(React.createElement(MetricRing, defaultProps));

    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('width', '100');
    expect(svg).toHaveAttribute('height', '100');
  });

  it('should accept custom size', () => {
    const { container } = render(React.createElement(MetricRing, {
      ...defaultProps,
      size: 150,
    }));

    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('width', '150');
    expect(svg).toHaveAttribute('height', '150');
  });

  it('should render the icon', () => {
    render(React.createElement(MetricRing, defaultProps));

    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });
});
