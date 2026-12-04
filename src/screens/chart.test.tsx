import { describe, expect, it, vi } from 'vitest';
import { useState } from 'preact/hooks';
import { fireEvent, render, screen } from '@testing-library/preact';
import type { AreaId, FoodId } from '../data/types';
import { sample } from '../logic/test-data';
import type { ChartLine } from './price-chart';
import { ChartScreen } from './chart';

// The canvas chart can't draw in the test browser: a stand-in lists what it was given.
vi.mock('./price-chart', () => ({
  PriceChart: ({ lines, description, onHover }: { lines: ChartLine[]; description: string; onHover: (t: string | null) => void }) => (
    <div data-testid="chart" aria-label={description}>
      {lines.map((l) => (
        <div key={l.area} data-testid={`line-${l.area}`} data-main={String(l.main)} data-first={l.data[0]?.time} data-last={l.data.at(-1)?.time}>
          {l.data.map((p) => ('value' in p ? p.value : 'gap')).join(',')}
        </div>
      ))}
      <button type="button" onClick={() => onHover('2026-10-01')}>hover Oct 2026</button>
      <button type="button" onClick={() => onHover('2025-10-01')}>hover Oct 2025</button>
    </div>
  ),
}));

const DEC_4_2026 = new Date(2026, 11, 4);

function Harness({ start, region }: { start: FoodId; region: AreaId }) {
  const [food, setFood] = useState<FoodId>(start);
  return <ChartScreen data={sample} region={region} today={DEC_4_2026} food={food} onFood={setFood} />;
}

function setup(food: FoodId, region: AreaId = 'S') {
  return render(<Harness start={food} region={region} />);
}
const line = (area: string) => screen.queryByTestId(`line-${area}`);

describe('Chart screen', () => {
  it('shows the latest price, area and month for the chosen region', () => {
    setup('eggs', 'S');
    expect(screen.getByTestId('quote').textContent).toBe('$2.37');
    expect(screen.getByText('per dozen · South average · October 2026')).toBeTruthy();
    expect(screen.getByText('Eggs, grade A, large, per doz.')).toBeTruthy();
  });

  it('AC6: real October 2026 numbers for ground beef West and bananas Midwest', () => {
    const { unmount } = setup('ground-beef', 'W');
    expect(screen.getByTestId('quote').textContent).toBe('$7.29');
    unmount();
    setup('bananas', 'MW');
    expect(screen.getByTestId('quote').textContent).toBe('$0.62');
  });

  it('uses the U.S. average with the note when the region is not published', () => {
    setup('eggs', 'W');
    expect(screen.getByTestId('quote').textContent).toBe('$2.32');
    expect(screen.getByText("The West isn't published for this food, so this uses the U.S. average.")).toBeTruthy();
  });

  it('shows "not published" for the change since a year ago (October 2025 is missing), never 0%', () => {
    setup('eggs', 'US');
    const year = screen.getByTestId('stat-year').textContent!;
    expect(year).toContain('not published');
    expect(year).toContain('October 2025 is missing');
    expect(screen.getByTestId('stat-month').textContent).toMatch(/[+−]?\$\d+\.\d\d \([+−]?\d+\.\d%\)/);
    expect(screen.getByTestId('stat-low').textContent).toContain('12-month low');
    expect(screen.getByTestId('stat-high').textContent).toContain('12-month high');
  });

  it('AC7: the eggs 5Y line has a break at October 2025', () => {
    setup('eggs', 'US');
    const us = line('US')!;
    expect(us.dataset.first).toBe('2021-11-01');
    expect(us.dataset.last).toBe('2026-10-01');
    const values = us.textContent!.split(',');
    expect(values).toHaveLength(60);
    expect(values[47]).toBe('gap'); // 2021-11 + 47 months = 2025-10
    expect(values).not.toContain('0');
  });

  it('AC7: names the missing month under the chart, only when it is in range', () => {
    setup('eggs', 'US');
    expect(screen.getByTestId('gaps').textContent).toBe('Break in the line: October 2025 was not published.');
    fireEvent.click(screen.getByRole('button', { name: '1Y' }));
    expect(screen.queryByTestId('gaps')).toBeNull();
  });

  it('AC8: each range button changes the dates shown', () => {
    setup('eggs', 'US');
    const first = () => line('US')!.dataset.first;
    const press = (r: string) => fireEvent.click(screen.getByRole('button', { name: r }));
    expect(screen.getByRole('button', { name: '5Y' }).getAttribute('aria-pressed')).toBe('true');
    press('1Y');
    expect(first()).toBe('2025-11-01');
    expect(screen.getByRole('button', { name: '1Y' }).getAttribute('aria-pressed')).toBe('true');
    press('10Y');
    expect(first()).toBe('2016-11-01');
    press('All');
    expect(first()).toBe('2000-01-01');
  });

  it('chicken breast "All" starts in 2006 with no line drawn at zero', () => {
    setup('chicken-breast', 'US');
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(line('US')!.dataset.first).toBe('2006-01-01');
    expect(line('US')!.textContent!.split(',')).not.toContain('0');
  });

  it('compares areas: one line per area that has data; unpublished areas are disabled', () => {
    setup('eggs', 'S');
    expect(line('S')!.dataset.main).toBe('true');
    expect(line('US')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'U.S.' }));
    expect(line('US')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'U.S.' }).getAttribute('aria-pressed')).toBe('true');
    const west = screen.getByRole('button', { name: 'West, not published for this food' }) as HTMLButtonElement;
    expect(west.disabled).toBe(true);
    // Turning a line off works, but the last one stays on.
    fireEvent.click(screen.getByRole('button', { name: 'U.S.' }));
    expect(line('US')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'South' }));
    expect(line('S')).toBeTruthy();
  });

  it('switching food resets the lines to the main area', () => {
    setup('eggs', 'S');
    fireEvent.click(screen.getByRole('button', { name: 'U.S.' }));
    fireEvent.change(screen.getByLabelText('Food'), { target: { value: 'ground-beef' } });
    expect(line('US')).toBeNull();
    expect(line('S')).toBeTruthy();
  });

  it('reads out a month when the chart is touched, including missing months', () => {
    setup('eggs', 'S');
    fireEvent.click(screen.getByRole('button', { name: 'U.S.' }));
    fireEvent.click(screen.getByText('hover Oct 2026'));
    expect(screen.getByTestId('readout').textContent).toBe('October 2026: South $2.37 · U.S. $2.32');
    fireEvent.click(screen.getByText('hover Oct 2025'));
    expect(screen.getByTestId('readout').textContent).toBe('October 2025: South not published · U.S. not published');
  });

  it('describes the chart for screen readers', () => {
    setup('eggs', 'S');
    expect(screen.getByTestId('chart').getAttribute('aria-label')).toBe(
      'Eggs, grade A large price per dozen, November 2021 to October 2026, for South. Gaps mark months not published.',
    );
  });

  it('shows the chart library credit link', () => {
    setup('eggs', 'S');
    const link = screen.getByRole('link', { name: /TradingView/ }) as HTMLAnchorElement;
    expect(link.href).toBe('https://www.tradingview.com/');
  });

  it('shows the chart library licence notice on the page', () => {
    setup('eggs', 'S');
    expect(screen.getByText(/TradingView Lightweight Charts\u2122/)).toBeTruthy();
    expect(screen.getByText(/Copyright \(с\) 2025 TradingView, Inc\./)).toBeTruthy();
  });

  it('can be read with the keyboard: arrow keys step through months', () => {
    setup('eggs', 'US');
    const chart = screen.getByRole('group', { name: /Use the left and right arrow keys/ });
    expect(chart.getAttribute('tabindex')).toBe('0');
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    expect(screen.getByTestId('readout').textContent).toBe('October 2026: U.S. $2.32');
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    expect(screen.getByTestId('readout').textContent).toMatch(/^September 2026: U.S. \$/);
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(screen.getByTestId('readout').textContent).toBe('October 2026: U.S. $2.32');
    fireEvent.keyDown(chart, { key: 'Home' });
    expect(screen.getByTestId('readout').textContent).toMatch(/^November 2021: /);
    fireEvent.keyDown(chart, { key: 'End' });
    expect(screen.getByTestId('readout').textContent).toBe('October 2026: U.S. $2.32');
    expect(screen.getByTestId('readout').getAttribute('aria-live')).toBe('polite');
  });
});
