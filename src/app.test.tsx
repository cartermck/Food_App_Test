import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/preact';
import { sample } from './logic/test-data';
import { App } from './app';
import { notifyPricesUpdated } from './offline';

// The canvas chart can't draw in the test browser.
vi.mock('./screens/price-chart', () => ({ PriceChart: () => <div data-testid="chart" /> }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  location.hash = '';
});

const DEC_4_2026 = new Date(2026, 11, 4);
const answerText = () => screen.getByTestId('answer').textContent!;
async function checkEggs() {
  await screen.findByRole('heading', { name: 'Is this a good price?' });
  fireEvent.change(screen.getByLabelText('Food'), { target: { value: 'eggs' } });
  fireEvent.input(screen.getByLabelText('Shelf price'), { target: { value: '5.49' } });
  fireEvent.input(screen.getByLabelText('Amount'), { target: { value: '18' } });
}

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

  it('AC9: the region survives closing and reopening the site, and Georgia sets the South', async () => {
    ok();
    const first = render(<App today={DEC_4_2026} />);
    await screen.findByRole('heading', { name: 'Is this a good price?' });
    fireEvent.click(screen.getByRole('button', { name: 'Region: U.S. average · Change' }));
    await screen.findByRole('heading', { name: 'Your region' });
    fireEvent.change(screen.getByLabelText('Or pick your state'), { target: { value: 'GA' } });
    first.unmount();
    location.hash = '';
    render(<App today={DEC_4_2026} />);
    await checkEggs();
    expect(screen.getByRole('button', { name: 'Region: South · Change' })).toBeTruthy();
    expect(answerText()).toContain('the South average ($2.37/dozen)');
  });

  it('AC3: with the region set to West, eggs use the U.S. average with the note', async () => {
    ok();
    localStorage.setItem('spc.region', JSON.stringify('W'));
    render(<App today={DEC_4_2026} />);
    await checkEggs();
    expect(answerText()).toContain("The West isn't published for this food, so this uses the U.S. average.");
  });

  it('remembers recent foods and opens on the last one', async () => {
    ok();
    const first = render(<App today={DEC_4_2026} />);
    await screen.findByRole('heading', { name: 'Is this a good price?' });
    fireEvent.change(screen.getByLabelText('Food'), { target: { value: 'milk' } });
    first.unmount();
    render(<App today={DEC_4_2026} />);
    await screen.findByRole('heading', { name: 'Is this a good price?' });
    expect((screen.getByLabelText('Food') as HTMLSelectElement).value).toBe('milk');
  });

  it('section 7 item 3: with storage blocked, the site still answers', async () => {
    ok();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    render(<App today={DEC_4_2026} />);
    await checkEggs();
    expect(answerText()).toContain('$5.49 for 18 eggs = $3.66 per dozen');
    fireEvent.click(screen.getByRole('button', { name: 'Region: U.S. average · Change' }));
    await screen.findByRole('heading', { name: 'Your region' });
    fireEvent.click(screen.getByRole('radio', { name: /South/ }));
    expect(screen.getByRole('radio', { name: /South/ }).getAttribute('aria-checked')).toBe('true');
  });

  it('AC11: after a check, only the region and recent foods are on the phone', async () => {
    ok();
    render(<App today={DEC_4_2026} />);
    await checkEggs();
    expect(Object.keys(localStorage).sort()).toEqual(['spc.recent']);
    expect(Object.values(localStorage).join(' ')).not.toContain('5.49');
  });

  it('offers to try again after a failed load, and recovers', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('down', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(sample), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    render(<App today={DEC_4_2026} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Is this a good price?' })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows the pick-your-region nudge until a region is chosen', async () => {
    ok();
    render(<App today={DEC_4_2026} />);
    await screen.findByText(/until you pick your region/);
    fireEvent.click(screen.getByRole('button', { name: 'Pick your region' }));
    fireEvent.click(await screen.findByRole('radio', { name: /South/ }));
    location.hash = 'check';
    fireEvent(window, new HashChangeEvent('hashchange'));
    await screen.findByRole('heading', { name: 'Is this a good price?' });
    expect(screen.queryByText(/until you pick your region/)).toBeNull();
  });

  it('swaps in a newer price file without clearing what was typed', async () => {
    const newer = structuredClone(sample);
    newer.foods.find((f) => f.id === 'eggs')!.areas.US!.prices[321] = 2.5;
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify(sample), { status: 200 }))
        .mockResolvedValueOnce(new Response(JSON.stringify(newer), { status: 200 })),
    );
    render(<App today={DEC_4_2026} />);
    await checkEggs();
    expect(screen.getByTestId('answer').textContent).toContain('($2.32/dozen)');
    notifyPricesUpdated();
    await screen.findByText(/\(\$2\.50\/dozen\)/);
    expect((screen.getByLabelText('Shelf price') as HTMLInputElement).value).toBe('5.49');
  });
});
