import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/preact';
import { sample } from './logic/test-data';
import { App } from './app';

afterEach(() => vi.unstubAllGlobals());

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
});
