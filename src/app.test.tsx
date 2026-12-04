import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/preact';
import { sample } from './logic/test-data';
import { App } from './app';

// The canvas chart can't draw in the test browser.
vi.mock('./screens/price-chart', () => ({ PriceChart: () => <div data-testid="chart" /> }));

afterEach(() => {
  vi.unstubAllGlobals();
  location.hash = '';
});

const ok = () => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(sample), { status: 200 })));

describe('App', () => {
  it('loads the price file and shows the check-a-price screen', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(sample), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Is this a good price?' })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('says plainly when the price file fails to load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 404 })));
    render(<App />);
    expect(await screen.findByText(/Couldn't load the prices/)).toBeTruthy();
  });

  it('rejects a file that is not the expected layout', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ schema: 2 }), { status: 200 })));
    render(<App />);
    expect(await screen.findByText(/Couldn't load the prices/)).toBeTruthy();
  });

  it('switches between the Check and Chart tabs', async () => {
    ok();
    render(<App />);
    await screen.findByRole('heading', { name: 'Is this a good price?' });
    expect(screen.getByRole('link', { name: 'Check' }).getAttribute('aria-current')).toBe('page');
    location.hash = 'chart';
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(await screen.findByRole('heading', { name: 'Price history' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Chart' }).getAttribute('aria-current')).toBe('page');
  });

  it('"See the price chart for this food" opens the chart for that food', async () => {
    ok();
    render(<App />);
    await screen.findByRole('heading', { name: 'Is this a good price?' });
    fireEvent.change(screen.getByLabelText('Food'), { target: { value: 'milk' } });
    fireEvent.input(screen.getByLabelText('Shelf price'), { target: { value: '4' } });
    fireEvent.input(screen.getByLabelText('Amount'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'See the price chart for this food' }));
    expect(await screen.findByRole('heading', { name: 'Price history' })).toBeTruthy();
    expect((screen.getByLabelText('Food') as HTMLSelectElement).value).toBe('milk');
  });
});
