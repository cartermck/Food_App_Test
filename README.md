# Food Price Tracker

Check whether a store's price for a food is a good deal compared with the official U.S. government average price for your region (BLS average prices, U.S. plus 4 regions, monthly).

**Status:** project skeleton only. The site shows a placeholder page.

## Run it
Needs Node 22.

```sh
npm install
npm run dev        # local site
npm test           # unit tests (Vitest)
npm run ci         # what the `ci` check runs: type check, tests, build
```

## Where things are
- `src/data/types.ts`: the data file contract (`public/data/prices.json`) shared by the site and the data robot. Don't change it without the Engineering Lead.
- `public/data/prices.sample.json`: a small sample with eggs (U.S., South) and ground beef (all 5 areas). **Only the October 2026 values are real BLS numbers, and October 2025 is blank (shutdown). Every other month is made up.** Regenerate with `node scripts/make-sample-data.mjs`.
- `.github/workflows/ci.yml`: the `ci` check on every pull request.

## Rules
- Missing months are `null`, never 0.
- Nothing a user types is stored.
- Every change goes through a pull request that passes `ci` and is reviewed by someone other than its builder.

Data: U.S. Bureau of Labor Statistics, public domain.
