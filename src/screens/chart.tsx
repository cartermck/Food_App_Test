import { useMemo, useState } from 'preact/hooks';
import { AREA_IDS, type AreaId, type FoodId, type PricesFile } from '../data/types';
import { REGION_NAMES } from '../logic/answer';
import { formatChange, missingMonths, RANGES, rangeWindow, toLineData, type Range } from '../logic/chart';
import { money } from '../logic/format';
import { changes, yearRange, type Change } from '../logic/history';
import { monthIndex, monthName, monthOfIndex } from '../logic/months';
import { pickReference } from '../logic/reference';
import { PriceChart, type ChartLine } from './price-chart';

interface Props {
  data: PricesFile;
  region: AreaId;
  today: Date;
  food: FoodId;
  onFood: (id: FoodId) => void;
}

/** Line colours per area, from the mockup, as CSS variables so they follow light and dark themes. */
const AREA_COLOR: Record<AreaId, string> = { US: '--chart-ink', NE: '--chart-ne', MW: '--chart-mw', S: '--chart-s', W: '--chart-w' };

function ChangeStat({ id, title, change, missing }: { id: string; title: string; change: Change | null; missing: number }) {
  return (
    <div class="stat" data-testid={id}>
      <small>{title}</small>
      {change ? (
        <b class={change.dollars > 0 ? 'up' : change.dollars < 0 ? 'down' : undefined}>{formatChange(change)}</b>
      ) : (
        <>
          <b>not published</b>
          <small>{monthName(missing)} is missing</small>
        </>
      )}
    </div>
  );
}

export function ChartScreen({ data, region, today, food: foodId, onFood }: Props) {
  const food = data.foods.find((f) => f.id === foodId) ?? data.foods[0]!;
  const ref = pickReference(food, region, today);
  const main: AreaId = ref?.area ?? 'US';
  const [range, setRange] = useState<Range>('5Y');
  // Areas drawn, main first. Reset when the food or main area changes.
  const [picked, setPicked] = useState<{ key: string; areas: AreaId[] }>({ key: '', areas: [] });
  const key = `${food.id}:${main}`;
  const areas = picked.key === key ? picked.areas : [main];
  const [hover, setHover] = useState<string | null>(null);

  const prices = food.areas[main]?.prices ?? [];
  const stats = changes(prices);
  const year = stats ? yearRange(prices, stats.month) : null;
  const win = rangeWindow(food, areas, range);

  const lines: ChartLine[] = useMemo(
    () =>
      win
        ? areas
            .filter((a) => food.areas[a])
            .map((a) => ({ area: a, color: AREA_COLOR[a], main: a === areas[0], data: toLineData(food.areas[a]!.prices, win.start, win.end) }))
        : [],
    [food, areas.join(','), win?.start, win?.end],
  );

  const toggle = (a: AreaId) => {
    const next = areas.includes(a) ? areas.filter((x) => x !== a) : [...areas, a];
    setPicked({ key, areas: next.length ? next : [a] });
  };

  const readout = (() => {
    if (!hover) return 'Touch the chart to read a month.';
    const i = monthIndex(hover.slice(0, 7));
    const parts = areas.map((a) => {
      const v = food.areas[a]?.prices[i];
      return `${REGION_NAMES[a]} ${v == null ? 'not published' : money(v)}`;
    });
    return `${monthName(i)}: ${parts.join(' · ')}`;
  })();

  /** Arrow keys move through months, like touching the chart (accessibility). */
  const onKey = (e: KeyboardEvent) => {
    if (!win) return;
    const cur = hover ? monthIndex(hover.slice(0, 7)) : null;
    let next: number | null = null;
    if (e.key === 'ArrowLeft') next = cur === null ? win.end : Math.max(win.start, cur - 1);
    else if (e.key === 'ArrowRight') next = cur === null ? win.end : Math.min(win.end, cur + 1);
    else if (e.key === 'Home') next = win.start;
    else if (e.key === 'End') next = win.end;
    if (next === null) return;
    e.preventDefault();
    setHover(`${monthOfIndex(next)}-01`);
  };

  const description = win
    ? `${food.name} price per ${food.unit}, ${monthName(win.start)} to ${monthName(win.end)}, for ${areas.map((a) => REGION_NAMES[a]).join(', ')}. Gaps mark months not published.`
    : `${food.name}: no prices published.`;

  const gaps = win ? missingMonths(prices, win.start, win.end) : [];
  const gapText =
    gaps.length === 0
      ? null
      : gaps.length <= 3
        ? `Break in the line: ${gaps.map(monthName).join(', ')} ${gaps.length === 1 ? 'was' : 'were'} not published.`
        : `Breaks in the line: ${gaps.length} months were not published.`;

  const note =
    ref?.note.kind === 'not-published'
      ? `The ${REGION_NAMES[ref.note.region]} isn't published for this food, so this uses the U.S. average.`
      : ref?.note.kind === 'region-behind'
        ? `The ${REGION_NAMES[ref.note.region]}'s newest price is from ${monthName(ref.note.regionMonth)}, so this uses the U.S. average.`
        : null;

  return (
    <section aria-labelledby="h-chart">
      <h1 id="h-chart">Price history</h1>
      <label for="food2">Food</label>
      <select id="food2" value={food.id} onChange={(e) => onFood(e.currentTarget.value as FoodId)}>
        {data.foods.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      <p class="official">{food.blsName}</p>

      {stats && (
        <>
          <div class="quote">
            <span class="big" data-testid="quote">
              {money(stats.price)}
            </span>
            <span class="per">
              per {food.unit} · {main === 'US' ? 'U.S. average' : `${REGION_NAMES[main]} average`} · {monthName(stats.month)}
            </span>
          </div>
          <div class="stats">
            <ChangeStat id="stat-month" title="Since last month" change={stats.sinceMonth} missing={stats.month - 1} />
            <ChangeStat id="stat-year" title="Since a year ago" change={stats.sinceYear} missing={stats.month - 12} />
            <div class="stat" data-testid="stat-low">
              <small>12-month low</small>
              <b>{year ? money(year.low) : '—'}</b>
            </div>
            <div class="stat" data-testid="stat-high">
              <small>12-month high</small>
              <b>{year ? money(year.high) : '—'}</b>
            </div>
            {note && (
              <p class="official stats-note">
                <em>{note}</em>
              </p>
            )}
          </div>
        </>
      )}

      <div class="ranges" role="group" aria-label="Time range">
        {RANGES.map((r) => (
          <button key={r} type="button" aria-pressed={r === range} onClick={() => setRange(r)}>
            {r}
          </button>
        ))}
      </div>
      <div
        class="fig-keys"
        role="group"
        tabIndex={0}
        aria-label="Price chart. Use the left and right arrow keys to read months."
        aria-describedby="chart-desc"
        onKeyDown={onKey}
      >
        <PriceChart lines={lines} description={description} onHover={setHover} cursor={hover} />
      </div>
      {gapText && (
        <p class="gaps" data-testid="gaps">
          {gapText}
        </p>
      )}
      <div class="readout" data-testid="readout" aria-live="polite">
        {readout}
      </div>
      <p class="chart-credit">
        Chart by{' '}
        <a href="https://www.tradingview.com/" target="_blank" rel="noopener">
          TradingView Lightweight Charts
        </a>
        <br />
        {/* Attribution notice required by the chart library's licence (its NOTICE file, v5.3.0). */}
        <span class="notice">TradingView Lightweight Charts™ Copyright (с) 2025 TradingView, Inc. https://www.tradingview.com/</span>
      </p>

      <h2>Compare areas</h2>
      <div class="chips areas" role="group" aria-label="Areas shown on the chart">
        {AREA_IDS.map((a) => {
          const has = !!food.areas[a];
          return (
            <button
              key={a}
              type="button"
              class="pill"
              style={{ '--c': `var(${AREA_COLOR[a]})` }}
              aria-pressed={areas.includes(a)}
              disabled={!has}
              aria-label={has ? undefined : `${REGION_NAMES[a]}, not published for this food`}
              onClick={() => toggle(a)}
            >
              <i />
              {REGION_NAMES[a]}
            </button>
          );
        })}
      </div>

      <details>
        <summary>About this data</summary>
        <ul>
          <li>Prices are BLS average prices: an average across all stores and brands in a whole region, not one store or city.</li>
          <li>Only the U.S. and 4 regions are published. Many foods have no regional price, so the app shows the U.S. average and says so.</li>
          <li>The newest price is last month's, posted about 10 days after the month ends.</li>
          <li>October 2025 was never published (federal shutdown). Missing months show as a break in the line.</li>
        </ul>
      </details>
    </section>
  );
}
