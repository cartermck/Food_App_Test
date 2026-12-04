import { useState } from 'preact/hooks';
import type { AreaId, Food, FoodId, PricesFile } from '../data/types';
import { answerText } from '../logic/answer';
import { yearRange } from '../logic/history';
import { pickReference } from '../logic/reference';
import { toPerUnit, unitsFor, type InputUnit } from '../logic/units';
import { Emphasize } from './emphasize';

interface Props {
  data: PricesFile;
  region: AreaId;
  /** False until the person has picked a region; shows a nudge to pick one. */
  regionChosen?: boolean;
  today: Date;
  initialFood?: FoodId;
  /** Recent food ids, newest first; shown as quick picks. */
  recent?: FoodId[];
  /** Called when a food is picked (the app keeps "recent foods"). */
  onFood?: (id: FoodId) => void;
  /** Shown as "Region: South · Change"; omitted until the region screen exists. */
  onChangeRegion?: () => void;
  onSeeChart?: (id: FoodId) => void;
}

const REGION_LABEL: Record<AreaId, string> = { US: 'U.S. average', NE: 'Northeast', MW: 'Midwest', S: 'South', W: 'West' };

/** Stripe and headline colours per label, from the mockup. */
const KIND_STYLE = {
  good: { stripe: 'var(--good)', ink: '#0f5a2e' },
  about: { stripe: '#3f5148', ink: '#1b1a10' },
  above: { stripe: 'var(--above)', ink: '#9b1c15' },
} as const;

export function CheckScreen({ data, region, regionChosen = true, today, initialFood, recent = [], onFood, onChangeRegion, onSeeChart }: Props) {
  const [foodId, setFoodId] = useState<FoodId>(initialFood ?? data.foods[0]!.id);
  const food = data.foods.find((f) => f.id === foodId) ?? data.foods[0]!;
  const [price, setPrice] = useState('');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState<InputUnit>(unitsFor(food.unit)[0]!);

  const pickFood = (id: FoodId) => {
    const next = data.foods.find((f) => f.id === id);
    if (!next) return;
    setFoodId(id);
    setUnit(unitsFor(next.unit)[0]!);
    onFood?.(id);
  };

  return (
    <section aria-labelledby="h-check">
      <h1 id="h-check">Is this a good price?</h1>
      {onChangeRegion && (
        <button class="pill" type="button" onClick={onChangeRegion}>
          Region: {REGION_LABEL[region]} · Change
        </button>
      )}
      {!regionChosen && onChangeRegion && (
        <p class="nudge">
          Answers use the U.S. average until you pick your region.{' '}
          <button type="button" class="link" onClick={onChangeRegion}>
            Pick your region
          </button>
        </p>
      )}
      <div style={{ marginTop: '14px' }}>
        <label for="food">Food</label>
        <select id="food" value={foodId} onChange={(e) => pickFood(e.currentTarget.value as FoodId)}>
          {data.foods.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <p class="official">Compared as: {food.blsName}</p>
        <QuickPicks data={data} ids={recent.filter((r) => r !== food.id).slice(0, 3)} onPick={pickFood} />
      </div>
      <form noValidate onSubmit={(e) => e.preventDefault()}>
        <div class="row">
          <div class="money">
            <label for="price">Shelf price</label>
            <span aria-hidden="true">$</span>
            <input id="price" inputMode="decimal" autoComplete="off" placeholder="5.49" value={price} onInput={(e) => setPrice(e.currentTarget.value)} />
          </div>
          <div>
            <label for="amt">Amount</label>
            <input
              id="amt"
              inputMode="decimal"
              autoComplete="off"
              placeholder={food.unit === 'dozen' ? '12' : '1'}
              value={amount}
              onInput={(e) => setAmount(e.currentTarget.value)}
            />
          </div>
          <div>
            <label for="unit">Unit</label>
            <select id="unit" value={unit} onChange={(e) => setUnit(e.currentTarget.value as InputUnit)}>
              {unitsFor(food.unit).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>
      </form>
      {/* One live region, always on the page, so screen readers read each new answer once. */}
      <div role="status" aria-live="polite">
        <AnswerCard food={food} region={region} today={today} price={price} amount={amount} unit={unit} onSeeChart={onSeeChart} />
      </div>
    </section>
  );
}

function AnswerCard(props: {
  food: Food;
  region: AreaId;
  today: Date;
  price: string;
  amount: string;
  unit: InputUnit;
  onSeeChart?: (id: FoodId) => void;
}) {
  const { food, region, today, price, amount, unit, onSeeChart } = props;
  const per = toPerUnit(price, amount, unit, food.unit);
  const ref = pickReference(food, region, today);
  if (!per.ok || !ref) {
    const touched = price.trim() !== '' || amount.trim() !== '';
    return (
      <div class="empty">
        <strong class={touched ? 'err' : undefined}>Enter a price and amount</strong> as the shelf shows them, for example $8.97 for 3 lb.
      </div>
    );
  }
  const range = yearRange(food.areas[ref.area]!.prices, ref.month);
  const a = answerText({ unit: food.unit, perUnit: per.perUnit, ref, range });
  const style = KIND_STYLE[a.label];
  return (
    <>
      <div class="tag" style={{ '--st': style.stripe }} data-testid="answer" data-kind={a.label}>
        <div class="math">{per.math}</div>
        <div class="verdict" style={{ color: style.ink }}>
          {a.headline}
        </div>
        <p>
          <Emphasize text={a.sentence} bold={a.emphasis} />
        </p>
        {a.notes.map((n) => (
          <p class="note" key={n}>
            <em>{n}</em>
          </p>
        ))}
        <p class="fine">{a.finePrint}</p>
      </div>
      {onSeeChart && (
        <button class="link" type="button" onClick={() => onSeeChart(food.id)}>
          See the price chart for this food
        </button>
      )}
    </>
  );
}

function QuickPicks({ data, ids, onPick }: { data: PricesFile; ids: FoodId[]; onPick: (id: FoodId) => void }) {
  const foods = ids.map((id) => data.foods.find((f) => f.id === id)).filter((f): f is Food => !!f);
  if (!foods.length) return null;
  return (
    <div class="chips" role="group" aria-label="Recent foods">
      {foods.map((f) => (
        <button key={f.id} type="button" class="pill" onClick={() => onPick(f.id)}>
          {f.name}
        </button>
      ))}
    </div>
  );
}
