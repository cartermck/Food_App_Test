import { useEffect, useState } from 'preact/hooks';
import { loadPrices } from './data/load';
import { DATA_FILE, IS_SAMPLE } from './data/source';
import type { PricesFile } from './data/types';
import { CheckScreen } from './screens/check';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: PricesFile };

export function App({ today = new Date() }: { today?: Date }) {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    loadPrices(import.meta.env.BASE_URL + DATA_FILE)
      .then((data) => setState({ kind: 'ready', data }))
      .catch(() => setState({ kind: 'error' }));
  }, []);

  return (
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
        {state.kind === 'ready' && <CheckScreen data={state.data} region="US" today={today} />}
      </main>
      <footer class="credit">Prices: U.S. Bureau of Labor Statistics average prices.</footer>
    </div>
  );
}
