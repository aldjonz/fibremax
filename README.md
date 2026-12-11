# Fibremax

MVP web app (mobile-only layout) that tracks how much fibre you eat, like a step counter for fibre.
Snap a snack or a plate, scan a barcode, or type a food; check the portions; fill the day's 30 g ring.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (daily totals, leaderboard, food matching, scoring)
npm run build
```

Open it on a phone over HTTPS (or localhost) for the camera to work.

## Demo mode

With no Supabase settings, the app runs on demo data stored in the browser:

- Barcodes are looked up live in Open Food Facts.
- Photos always return the same plate, over a made-up week of meals. Add `?demoPhoto=nomatch` to the URL to see the "couldn't identify" path.
- Typed foods come from a small demo table (`src/lib/api/demoFoods.ts`); the backend uses full CoFID data.
- Research cards are generic examples.

## Backend (Supabase)

Needs Docker running.

```sh
npx supabase start          # local stack; prints API_URL and PUBLISHABLE_KEY
npx supabase db reset       # re-apply migrations + seed
cp .env.example .env.local  # fill in API_URL and PUBLISHABLE_KEY, then restart `npm run dev`
```

- **Database** (`supabase/migrations`): `foods`, `meals`, `scans`, `products` (Open Food Facts cache), `research` (cache), `rate_limits`.
  The public key can only read foods, scans and stats. Every write goes through an Edge Function, and the server works out the fibre score itself.
- **Edge Functions** (`supabase/functions`):
  - `scan-meal`: lists the foods in a photo with an estimated portion for each. The AI names and weighs; the fibre comes from CoFID where the food is in it (`_shared/foodMatch.ts`), or the AI's estimate where it isn't. Records nothing and stores no photo.
  - `meals`: the fibre diary (list, add, remove, look up a barcode). Works out every fibre figure itself.
  - `scan`: records a barcode scan (Open Food Facts, cached 30 days) or a known food by id.
  - `scan-photo`: names the food in a photo with an AI model (Cloudflare Workers AI, Llama 4 Scout). Records nothing, because the app may cancel it when it spots a barcode. The photo is never stored.
  - `research`: PubMed papers on the food plus fibre and gut health. With an AI provider set, it turns them into three cited claims; without one, the strongest papers are shown. Cached per food.
- **Food data**: `supabase/seed.sql` holds 2,444 foods from UK CoFID 2021, built by `scripts/import_cofid.py` from the gov.uk spreadsheet (see the script for the fibre rules: AOAC fibre, or NSP × 1.3 where only NSP exists). Contains public sector information licensed under the Open Government Licence v3.0. Hosted: `npx supabase db push --include-seed`.
- **Keys**: copy `supabase/functions/.env.example` to `supabase/functions/.env` and add a free Cloudflare account ID and Workers AI token to turn on photos and AI summaries. (Mistral no longer has a free API plan.) Without it, photos show "Photo recognition is off for now".
- On Windows the local function server may not pick up edits: run `docker restart supabase_edge_runtime_fibremax`.
- Rate limits per caller (hashed IP): 60 scans per 10 min, 30 photos per hour, 20 new research lookups per hour.

## The fibre diary

- Each browser makes its own random id (`src/lib/device.ts`) in place of an account. It is the only key to that diary: `meals` has no public access, and clearing the browser's data starts a new one.
- Days, weeks and streaks use the phone's own clock (`src/lib/intake.ts`). The goal is 30 g a day, the UK recommendation for adults.
- Two tabs: Tracking (the ring, the week, the leaderboard) and History (every entry from the last 90 days, by day).
- The leaderboard's other players are made up (`src/lib/leaderboard.ts`).
- In a meal, foods with at least 6 g of fibre per 100 g light up gold ("High fibre") and 3 g or more light up mint ("Good fibre"), the UK claim thresholds. Every food opens the studies on it.

## The research path (hidden)

Scoring a single food and showing the research on it still works, but nothing links to it. It starts at `/research`.

## Scoring (research path)

- Bands follow UK/EU claims: under 3 g fibre per 100 g is low, 3 g+ is a source of fibre, 6 g+ is high.
- Score = grams of fibre per 100 g × 10, capped at 100.
- The headline score is the average of every scan by everyone.

## Scanning rules

- The camera reads barcodes from the live feed automatically.
- When the shutter is pressed, the photo is checked for a barcode while it is sent for food recognition. If a barcode is found, the recognition request is cancelled and the barcode is used (`src/lib/scanFlow.ts`).

## Design system

- Tokens: `src/design/tokens.ts`, served as CSS custom properties by a small Vite plugin. Components use only `var(--…)` values.
- Components: `src/components/`.
- Living style guide: `/styleguide` (the info button on Home).
