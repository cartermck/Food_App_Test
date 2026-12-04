import { useEffect, useState } from 'preact/hooks';
import { loadPrices } from './data/load';
import { DATA_FILE, IS_SAMPLE } from './data/source';
import type { AreaId, FoodId, PricesFile } from './data/types';
import { ChartScreen } from './screens/chart';
import { CheckScreen } from './screens/check';
import { RegionScreen } from './screens/region';
import { addRecent, loadRecent, loadRegion, saveRegion } from './state/memory';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: PricesFile };
type View = 'check' | 'chart' | 'region';
const VIEWS: View[] = ['check', 'chart', 'region'];

function viewFromHash(): View {
  const v = location.hash.slice(1);
  return (VIEWS as string[]).includes(v) ? (v as View) : 'check';
}

export function App({ today = new Date() }: { today?: Date }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [view, setView] = useState<View>(viewFromHash);
  // Until a region is picked, answers use the U.S. average.
  const [region, setRegionState] = useState<AreaId>(() => loadRegion() ?? 'US');
  const [regionChosen, setRegionChosen] = useState(() => loadRegion() !== null);
  const [attempt, setAttempt] = useState(0);
  const [recent, setRecent] = useState<FoodId[]>(loadRecent);
  const [chartFood, setChartFood] = useState<FoodId>(() => recent[0] ?? 'eggs');

  /** Sets the region for this visit; returns false if it couldn't be saved on the phone. */
  const setRegion = (r: AreaId) => {
    setRegionState(r);
    setRegionChosen(true);
    return saveRegion(r);
  };

  useEffect(() => {
    setState({ kind: 'loading' });
    loadPrices(import.meta.env.BASE_URL + DATA_FILE)
      .then((data) => setState({ kind: 'ready', data }))
      .catch(() => setState({ kind: 'error' }));
  }, [attempt]);

  // A newer price file arrived in the background: swap the numbers in without clearing the screen.
  useEffect(() => {
    const refresh = () => {
      loadPrices(import.meta.env.BASE_URL + DATA_FILE)
        .then((data) => setState({ kind: 'ready', data }))
        .catch(() => undefined);
    };
    addEventListener('prices-updated', refresh);
    return () => removeEventListener('prices-updated', refresh);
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
            <div class="status-msg" role="alert">
              <p class="err">Couldn't load the prices. Check your connection and try again.</p>
              <button type="button" class="pill" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </div>
          )}
          {state.kind === 'ready' && view === 'check' && (
            <CheckScreen
              data={state.data}
              region={region}
              regionChosen={regionChosen}
              today={today}
              initialFood={recent[0]}
              recent={recent}
              onFood={(id) => setRecent(addRecent(id))}
              onChangeRegion={() => go('region')}
              onSeeChart={(id) => {
                setChartFood(id);
                go('chart');
              }}
            />
          )}
          {state.kind === 'ready' && view === 'chart' && (
            <ChartScreen data={state.data} region={region} today={today} food={chartFood} onFood={setChartFood} />
          )}
          {state.kind === 'ready' && view === 'region' && <RegionScreen data={state.data} region={region} onRegion={setRegion} />}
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
        <a href="#region" aria-current={view === 'region' ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
            <circle cx="12" cy="9.5" r="2.5" />
          </svg>
          Region
        </a>
      </nav>
    </>
  );
}
