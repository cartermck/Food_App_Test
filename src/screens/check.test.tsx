import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/preact';
import type { AreaId, FoodId } from '../data/types';
import { sample } from '../logic/test-data';
import { CheckScreen } from './check';

const DEC_4_2026 = new Date(2026, 11, 4);

function setup(food: FoodId, region: AreaId = 'S') {
  const utils = render(<CheckScreen data={sample} region={region} today={DEC_4_2026} initialFood={food} />);
  const type = (price: string, amount: string, unit?: string) => {
    fireEvent.input(screen.getByLabelText('Shelf price'), { target: { value: price } });
    fireEvent.input(screen.getByLabelText('Amount'), { target: { value: amount } });
    if (unit) fireEvent.change(screen.getByLabelText('Unit'), { target: { value: unit } });
  };
  return { ...utils, type };
}

const answer = () => screen.queryByTestId('answer');

describe('Check a price screen', () => {
  it('asks for a price and amount before anything is typed', () => {
    setup('eggs');
    expect(screen.getByText(/Enter a price and amount/)).toBeTruthy();
    expect(answer()).toBeNull();
  });

  it('lists the 15 foods and shows the official name of the chosen one', () => {
    setup('eggs');
    const options = (screen.getByLabelText('Food') as HTMLSelectElement).options;
    expect(options).toHaveLength(15);
    expect(screen.getByText('Compared as: Eggs, grade A, large, per doz.')).toBeTruthy();
  });

  it('offers units that fit the food', () => {
    setup('eggs');
    const units = () => [...(screen.getByLabelText('Unit') as HTMLSelectElement).options].map((o) => o.value);
    expect(units()).toEqual(['eggs', 'dozen']);
    fireEvent.change(screen.getByLabelText('Food'), { target: { value: 'milk' } });
    expect(units()).toEqual(['gallon', 'half gallon', 'quart', 'fl oz']);
    expect(screen.getByText('Compared as: Milk, fresh, whole, fortified, per gal.')).toBeTruthy();
  });

  it('AC2: $5.49 for 18 eggs shows the math line, as you type', () => {
    const { type } = setup('eggs');
    type('5.49', '18');
    expect(answer()!.textContent).toContain('$5.49 for 18 eggs = $3.66 per dozen');
  });

  it('Above average: 18 eggs for $5.49 in the South', () => {
    const { type } = setup('eggs', 'S');
    type('5.49', '18');
    const text = answer()!.textContent!;
    expect(text).toContain('Above average.');
    expect(text).toContain('Your $3.66/dozen is 54% above the South average ($2.37/dozen) for October 2026.');
    expect(text).toContain('Government averages mix all stores and brands. Organic or premium items will usually look expensive.');
  });

  it('AC3 Fallback: eggs in the West use the U.S. average and say so', () => {
    const { type } = setup('eggs', 'W');
    type('5.49', '18');
    const text = answer()!.textContent!;
    expect(text).toContain('the U.S. average ($2.32/dozen) for October 2026.');
    expect(text).toContain("The West isn't published for this food, so this uses the U.S. average.");
  });

  it('Good deal: ground beef $5.49 a lb in the South', () => {
    const { type } = setup('ground-beef', 'S');
    type('5.49', '1');
    const text = answer()!.textContent!;
    expect(text).toContain('Good deal.');
    expect(text).toContain('13% below the South average ($6.32/lb)');
  });

  it('About average: bananas $1.89 for 3 lb in the South', () => {
    const { type } = setup('bananas', 'S');
    type('1.89', '3');
    expect(answer()!.textContent).toContain('About average.');
  });

  it('Stale: potatoes in the West say the newest price is from September 2026', () => {
    const { type } = setup('potatoes', 'W');
    type('4.99', '5');
    expect(answer()!.textContent).toContain('Newest government price is from September 2026; it may be out of date.');
  });

  it('Region behind: bread in the Northeast uses the U.S. average', () => {
    const { type } = setup('bread', 'NE');
    type('2', '1');
    expect(answer()!.textContent).toContain("The Northeast's newest price is from April 2026, so this uses the U.S. average.");
  });

  it('converts other units, e.g. 24 oz', () => {
    const { type } = setup('ground-beef', 'S');
    type('9', '24', 'oz');
    expect(answer()!.textContent).toContain('$9.00 for 24 oz = $6.00 per lb');
  });

  it.each([
    ['', '18'],
    ['0', '18'],
    ['abc', '18'],
    ['5.49', '0'],
    ['5.49', 'x'],
    ['5,49', '18'],
  ])('AC5: price %j and amount %j show "Enter a price and amount" and no answer', (price, amount) => {
    const { type } = setup('eggs');
    type(price, amount);
    expect(answer()).toBeNull();
    expect(screen.getByText(/Enter a price and amount/)).toBeTruthy();
  });

  it('AC11: nothing typed is stored on the phone, and a fresh open starts empty', () => {
    localStorage.clear();
    const { type, unmount } = setup('eggs');
    type('5.49', '18');
    const stored = Object.keys(localStorage).map((k) => localStorage.getItem(k)).join(' ');
    expect(stored).not.toContain('5.49');
    unmount();
    setup('eggs');
    expect((screen.getByLabelText('Shelf price') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Amount') as HTMLInputElement).value).toBe('');
  });

  it('never shows the banned words', () => {
    const { type } = setup('ground-beef', 'S');
    type('1', '1');
    const all = document.body.textContent!.toLowerCase();
    for (const banned of ['cheapest', 'best price', 'market price today']) expect(all).not.toContain(banned);
  });

  it('shows recent foods as quick picks (not the current food)', () => {
    const onFood = vi.fn();
    render(<CheckScreen data={sample} region="S" today={DEC_4_2026} initialFood="eggs" recent={['eggs', 'milk', 'bread']} onFood={onFood} />);
    const group = screen.getByRole('group', { name: 'Recent foods' });
    expect([...group.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Milk, whole', 'Bread, white']);
    fireEvent.click(screen.getByRole('button', { name: 'Milk, whole' }));
    expect(onFood).toHaveBeenCalledWith('milk');
    expect((screen.getByLabelText('Food') as HTMLSelectElement).value).toBe('milk');
  });

  it('nudges to pick a region until one is chosen', () => {
    const onChangeRegion = vi.fn();
    const { rerender } = render(
      <CheckScreen data={sample} region="US" regionChosen={false} today={DEC_4_2026} initialFood="eggs" onChangeRegion={onChangeRegion} />,
    );
    expect(screen.getByText(/Answers use the U.S. average until you pick your region./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pick your region' }));
    expect(onChangeRegion).toHaveBeenCalled();
    rerender(<CheckScreen data={sample} region="S" regionChosen today={DEC_4_2026} initialFood="eggs" onChangeRegion={onChangeRegion} />);
    expect(screen.queryByText(/until you pick your region/)).toBeNull();
  });

  it('announces the answer through one polite live region that is always on the page', () => {
    const { type } = setup('eggs');
    const live = screen.getByRole('status');
    expect(live.getAttribute('aria-live')).toBe('polite');
    type('5.49', '18');
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(live.textContent).toContain('$3.66 per dozen');
  });
});
