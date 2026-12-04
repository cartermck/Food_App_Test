# Shelf Price Check (food price tracker)

A phone-friendly website that tells you, in the store, whether a shelf price is good compared with the U.S. government's average price for your region (BLS average prices: the U.S. plus 4 regions, monthly), and shows how that food's price has moved over time.

**Status:** the three screens are built. The site still uses **sample data**: only the October 2026 values are real BLS numbers (see below). The data robot (Backend) produces the real file; the switch is one line in `src/data/source.ts`.

## The three screens
- **Check:** pick a food, type the shelf price and amount in any unit (oz, lb, g, kg; eggs or dozen; fl oz, quart, half gallon, gallon). The answer shows the math, a label (Good deal at 10% or more below; About average; Above average at 10% or more above), the region and month used, the past year's low and high, and any notes (region not published, region behind, out of date). Wording is word for word from spec section 5.
- **Chart:** 1Y / 5Y / 10Y / All, latest price, change since last month and a year ago, 12-month low and high, and other areas on the same chart. Missing months (like October 2025) are a break in the line. Readable by touch or with the arrow keys.
- **Region:** pick one of the 4 regions, or a state. Saved on the phone.

## Privacy
- Nothing you type is stored or sent anywhere. The phone remembers only your region and your last 4 foods.
- No outside requests: the font is bundled with the site.
- If the phone blocks storage (private browsing), the site still works and says it couldn't save your region.

## Offline
After the first visit, the site and the last price file stay on the phone (`public/sw.js`), so it opens with no signal. Each time it opens with signal it checks for a newer price file in the background and swaps the new numbers in on the same visit.

## Run it
Needs Node 22.

```sh
npm install
npm run dev        # local site
npm test           # unit tests (Vitest)
npm run test:e2e   # screen tests (Playwright, 390 px phone, builds the site first)
npm run ci         # what the `ci` check runs: type check, unit tests, build, screen tests
```

## Where things are
- `src/logic/`: the price math, one plain function per job, with tests (units, percent and label, which average to use, history, answer wording).
- `src/screens/`: the Check, Chart and Region screens. `price-chart.tsx` wraps TradingView Lightweight Charts.
- `src/state/memory.ts`: the only code that touches phone storage.
- `src/data/types.ts`: the data file contract (`public/data/prices.json`) shared with the data robot. Don't change it without the Engineering Lead.
- `public/data/prices.sample.json`: all 15 foods. **Only the October 2026 values in data-sources.md are real; every other month is made up.** Regenerate with `node scripts/make-sample-data.mjs`.
- `scripts/data/`: the data robot's build and safety checks (Backend).
- `e2e/`: screen tests for spec acceptance checks 2–5 and 7–11, offline use, and an automated WCAG 2.1 AA scan in light and dark.
- `.github/workflows/ci.yml`: the `ci` check on every pull request. Keep the job name `ci`: it's the required check on `main`.

## Rules
- Missing months are `null`, never 0.
- Never say "cheapest", "best price" or "market price today".
- Every change goes through a pull request that passes `ci` and is reviewed by someone other than its builder.

## Credits
Prices: U.S. Bureau of Labor Statistics, public domain.
Charts: TradingView Lightweight Charts™ Copyright (с) 2025 TradingView, Inc. https://www.tradingview.com/ (Apache 2.0; the notice and link are shown on the chart screen).
Font: Archivo (SIL Open Font License), via Fontsource.
