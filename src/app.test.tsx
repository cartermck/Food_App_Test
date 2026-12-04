import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/preact';
import { App } from './app';

describe('App placeholder page', () => {
  it('shows the product name as the page heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Food Price Tracker');
  });

  it('says the site is still being built', () => {
    render(<App />);
    expect(screen.getByText(/being built/i)).toBeTruthy();
  });
});
