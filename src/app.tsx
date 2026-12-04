import { useEffect, useState } from 'preact/hooks';
import { loadPrices } from './data/load';
import { DATA_FILE, IS_SAMPLE } from './data/source';
import type { FoodId, PricesFile } from './data/types';
import { ChartScreen } from './screens/chart';
import { CheckScreen } from './screens/check';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: PricesFile };
type View = 'check' | 'chart';
const VIEWS: View[] = ['check', 'chart'];

function viewFromHash(): View {
  const v = location.hash.slice(1);
  return (VIEWS as string[]).includes(v) ? (v as View) : 'check';
}

export function App({ today = new Date() }: { today?: Date }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [view, setView] = useState<View>(viewFromHash);
  const [chartFood, setChartFood] = useState<FoodId>('eggs');

  useEffect(() => {
    loadPrices(import.meta.env.BASE_URL + DATA_FILE)
      .then((data) => setState({ kind: 'ready', data }))
      .catch(() => setState({ kind: 'error' }));
  }, []);

  useEffect(() => {
    const onHash = () => {
      setView(viewFromHash());
      window.scrollTo?.(0, 0);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  const go = (v: View) => {
    location.hash = v;
    setView(v);
  };

  return (
    <>
      <div class="wrap">
        <header class="top">
          <span class="brand">Shelf Price Check</span>
          {IS_SAMPLE && <span class="sample">Sample data</span>}
        </header>
        <main>
          {state.kind === 'loading' && <p class="status-msg">Loading prices…</p>}
          {state.kind === 'error' && (
            <p class="status-msg err" role="alert">
              Couldn't load the prices. Check your connection and try again.
            </p>
          )}
          {state.kind === 'ready' && view === 'check' && (
            <CheckScreen
              data={state.data}
              region="US"
              today={today}
              onSeeChart={(id) => {
                setChartFood(id);
                go('chart');
              }}
            />
          )}
          {state.kind === 'ready' && view === 'chart' && (
            <ChartScreen data={state.data} region="US" today={today} food={chartFood} onFood={setChartFood} />
          )}
        </main>
        <footer class="credit">Prices: U.S. Bureau of Labor Statistics average prices.</footer>
      </div>
      <nav class="tabs" aria-label="Screens">
        <a href="#check" aria-current={view === 'check' ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 12V4h8l10 10-8 8z" />
            <circle cx="7.5" cy="8.5" r="1.5" />
          </svg>
          Check
        </a>
        <a href="#chart" aria-current={view === 'chart' ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 19h18M4 15l5-5 4 3 7-8" />
          </svg>
          Chart
        </a>
      </nav>
    </>
  );
}
