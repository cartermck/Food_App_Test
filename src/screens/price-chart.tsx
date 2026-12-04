import { useEffect, useRef, useState } from 'preact/hooks';
import { createChart, LineSeries, type IChartApi, type ISeriesApi, type MouseEventParams, type Time } from 'lightweight-charts';
import type { AreaId } from '../data/types';
import { money } from '../logic/format';
import { segments, type LinePoint } from '../logic/chart';

export interface ChartLine {
  area: AreaId;
  /** CSS colour, or a CSS variable name such as "--chart-ink" (resolved for the current theme). */
  color: string;
  main: boolean;
  data: LinePoint[];
}

interface Props {
  lines: ChartLine[];
  /** Text description for screen readers. */
  description: string;
  /** Called with the hovered month ("2026-10-01") or null when the pointer leaves. */
  onHover: (time: string | null) => void;
  /** Month to mark with the crosshair when reading the chart by keyboard ("2026-10-01"). */
  cursor?: string | null;
}

function cssVar(el: Element, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

/** The canvas can't read CSS variables, so look them up for the current theme. */
function resolve(el: HTMLElement, color: string): string {
  return color.startsWith('--') ? cssVar(el, color) : color;
}

/**
 * TradingView Lightweight Charts line chart, one line per area. Missing months are blank points,
 * which the library draws as a break. The TradingView attribution logo stays on (licence).
 */
export function PriceChart({ lines, description, onHover, cursor }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<'Line'>[]>([]);
  const [themeTick, setThemeTick] = useState(0);
  const hover = useRef(onHover);
  hover.current = onHover;

  useEffect(() => {
    const el = box.current!;
    const c = createChart(el, {
      autoSize: true,
      layout: { attributionLogo: true, background: { color: 'transparent' }, fontFamily: "'Archivo Variable', system-ui, sans-serif", fontSize: 13 },
      localization: { priceFormatter: (p: number) => money(p) },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true },
      handleScale: false,
      handleScroll: { mouseWheel: false, pressedMouseMove: false, horzTouchDrag: false, vertTouchDrag: false },
    });
    chart.current = c;
    const move = (p: MouseEventParams<Time>) => hover.current(p.time ? String(p.time) : null);
    c.subscribeCrosshairMove(move);

    const theme = () => {
      setThemeTick((t) => t + 1);
      c.applyOptions({
        layout: { textColor: cssVar(el, '--chart-mute') },
        grid: { vertLines: { visible: false }, horzLines: { color: cssVar(el, '--chart-line') } },
      });
    };
    theme();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', theme);
    return () => {
      mq?.removeEventListener?.('change', theme);
      c.unsubscribeCrosshairMove(move);
      c.remove();
      chart.current = null;
      series.current = [];
    };
  }, []);

  useEffect(() => {
    const c = chart.current;
    const el = box.current;
    if (!c || !el) return;
    series.current.forEach((s) => c.removeSeries(s));
    // Draw the main area last so it sits on top.
    const ordered = [...lines].sort((a, b) => Number(a.main) - Number(b.main));
    // One series per unbroken run, so missing months show as a real break.
    series.current = ordered.flatMap((l) => {
      const runs = segments(l.data);
      return runs.map((run, i) => {
        const s = c.addSeries(LineSeries, {
          color: resolve(el, l.color),
          lineWidth: l.main ? 3 : 2,
          priceLineVisible: false,
          lastValueVisible: l.main && i === runs.length - 1,
          crosshairMarkerVisible: true,
        });
        s.setData(run.map((p) => ({ time: p.time as Time, value: p.value })));
        return s;
      });
    });
    // An invisible series holding every month keeps a missing month's slot on the time axis.
    const spacer = c.addSeries(LineSeries, { visible: false, priceLineVisible: false, lastValueVisible: false });
    spacer.setData((lines[0]?.data ?? []).map((p) => ({ time: p.time as Time })));
    series.current.push(spacer);
    c.timeScale().fitContent();
  }, [lines, themeTick]);

  // Keyboard reading: move the crosshair to the chosen month on the main line.
  useEffect(() => {
    const c = chart.current;
    const main = series.current.find((s) => s.options().lastValueVisible) ?? series.current[0];
    if (!c || !main) return;
    if (!cursor) {
      c.clearCrosshairPosition();
      return;
    }
    const point = lines.find((l) => l.main)?.data.find((p) => p.time === cursor);
    if (point && 'value' in point) c.setCrosshairPosition(point.value, cursor as Time, main);
  }, [cursor]);

  return (
    <div class="fig">
      <div ref={box} class="fig-canvas" />
      {/* Text version of the chart for screen readers; the chart area itself holds the library's logo link. */}
      <p class="sr" id="chart-desc" data-testid="chart-desc">
        {description}
      </p>
    </div>
  );
}
