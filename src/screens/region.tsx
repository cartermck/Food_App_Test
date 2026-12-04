import { useState } from 'preact/hooks';
import type { AreaId, PricesFile } from '../data/types';
import { REGION_NAMES } from '../logic/answer';

type RegionId = Exclude<AreaId, 'US'>;

const EXAMPLES: Record<RegionId, string> = {
  NE: 'New York, Pennsylvania, New England',
  MW: 'Ohio, Illinois, Michigan, Minnesota',
  S: 'Texas, Florida, Georgia, Virginia',
  W: 'California, Washington, Arizona, Colorado',
};

/** State names for the codes in the data file's `states` list. */
export const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

interface Props {
  data: PricesFile;
  region: AreaId;
  /** Sets the region. Returns false if it couldn't be saved on this phone. */
  onRegion: (r: RegionId) => boolean | void;
}

export function RegionScreen({ data, region, onRegion }: Props) {
  const [state, setState] = useState('');
  const [saved, setSaved] = useState('');
  const states = Object.keys(data.states)
    .filter((code) => STATE_NAMES[code])
    .sort((a, b) => STATE_NAMES[a]!.localeCompare(STATE_NAMES[b]!));

  return (
    <section aria-labelledby="h-region">
      <h1 id="h-region">Your region</h1>
      <p class="lede">Government food prices are published for 4 large regions. Prices are compared with your region's average.</p>
      <div class="regions" role="radiogroup" aria-labelledby="h-region">
        {(Object.keys(EXAMPLES) as RegionId[]).map((r) => (
          <button
            key={r}
            type="button"
            class="region"
            role="radio"
            aria-checked={r === region}
            onClick={() => {
              const ok = onRegion(r) !== false;
              setState('');
              setSaved(ok ? `Saved: ${REGION_NAMES[r]}.` : `${REGION_NAMES[r]} is set for this visit, but it couldn't be saved on this phone.`);
            }}
          >
            <b>{REGION_NAMES[r]}</b>
            <span>{EXAMPLES[r]} and more</span>
          </button>
        ))}
      </div>
      <div style={{ marginTop: '16px' }}>
        <label for="state">Or pick your state</label>
        <select
          id="state"
          value={state}
          onChange={(e) => {
            const code = e.currentTarget.value;
            setState(code);
            const r = data.states[code];
            if (!r) return;
            const ok = onRegion(r) !== false;
            setSaved(
              `${STATE_NAMES[code]} is in the ${REGION_NAMES[r]} region. ` +
                (ok ? 'Saved.' : "It's set for this visit, but it couldn't be saved on this phone."),
            );
          }}
        >
          <option value="">Choose a state</option>
          {states.map((code) => (
            <option key={code} value={code}>
              {STATE_NAMES[code]}
            </option>
          ))}
        </select>
      </div>
      <p class="saved" aria-live="polite">
        {saved}
      </p>
      <p class="small-note">Your region and recent foods are saved on this phone only. Prices you type are never saved.</p>
    </section>
  );
}
