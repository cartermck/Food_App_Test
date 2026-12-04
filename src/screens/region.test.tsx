import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/preact';
import { sample } from '../logic/test-data';
import { RegionScreen } from './region';

describe('Region screen', () => {
  it('shows the 4 regions as a radio group with the current one checked', () => {
    render(<RegionScreen data={sample} region="MW" onRegion={() => {}} />);
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual([
      'NortheastNew York, Pennsylvania, New England and more',
      'MidwestOhio, Illinois, Michigan, Minnesota and more',
      'SouthTexas, Florida, Georgia, Virginia and more',
      'WestCalifornia, Washington, Arizona, Colorado and more',
    ]);
    expect(screen.getByRole('radio', { name: /Midwest/ }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: /South/ }).getAttribute('aria-checked')).toBe('false');
  });

  it('picking a region card saves it and says so', () => {
    const onRegion = vi.fn();
    render(<RegionScreen data={sample} region="US" onRegion={onRegion} />);
    fireEvent.click(screen.getByRole('radio', { name: /West/ }));
    expect(onRegion).toHaveBeenCalledWith('W');
    expect(screen.getByText('Saved: West.')).toBeTruthy();
  });

  it('AC9: picking Georgia sets the South', () => {
    const onRegion = vi.fn();
    render(<RegionScreen data={sample} region="US" onRegion={onRegion} />);
    fireEvent.change(screen.getByLabelText('Or pick your state'), { target: { value: 'GA' } });
    expect(onRegion).toHaveBeenCalledWith('S');
    expect(screen.getByText('Georgia is in the South region. Saved.')).toBeTruthy();
  });

  it('lists all 50 states and DC by name, A to Z', () => {
    render(<RegionScreen data={sample} region="US" onRegion={() => {}} />);
    const opts = [...(screen.getByLabelText('Or pick your state') as HTMLSelectElement).options].slice(1);
    expect(opts).toHaveLength(51);
    expect(opts[0]!.textContent).toBe('Alabama');
    expect(opts.map((o) => o.textContent)).toContain('District of Columbia');
    const names = opts.map((o) => o.textContent!);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('says what is saved on the phone', () => {
    render(<RegionScreen data={sample} region="US" onRegion={() => {}} />);
    expect(screen.getByText('Your region and recent foods are saved on this phone only. Prices you type are never saved.')).toBeTruthy();
  });

  it('says the region could not be saved when storage is blocked', () => {
    render(<RegionScreen data={sample} region="US" onRegion={() => false} />);
    fireEvent.click(screen.getByRole('radio', { name: /West/ }));
    expect(screen.getByText("West is set for this visit, but it couldn't be saved on this phone.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Or pick your state'), { target: { value: 'GA' } });
    expect(screen.getByText("Georgia is in the South region. It's set for this visit, but it couldn't be saved on this phone.")).toBeTruthy();
    expect(screen.queryByText(/Saved/)).toBeNull();
  });
});
