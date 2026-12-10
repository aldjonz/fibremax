# Fibremax

MVP web app (mobile-only layout) that tells you whether a food is high in fibre.
Snap a single food, point the camera at a barcode, or type the food's name.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (scoring, barcode-vs-photo race)
npm run build
```

Open it on a phone over HTTPS (or localhost) for the camera to work.

## Demo mode

With no Supabase settings, the app runs on demo data stored in the browser:

- Barcodes are looked up live in Open Food Facts.
- Photos always return porridge oats. Add `?demoPhoto=nomatch` to the URL to see the "couldn't identify" path.
- Typed foods come from a small demo table (`src/lib/api/demoFoods.ts`); the backend uses full CoFID data.
- Research cards are generic examples.

## Backend (Supabase)

Needs Docker running.

```sh
npx supabase start          # local stack; prints API_URL and PUBLISHABLE_KEY
npx supabase db reset       # re-apply migrations + seed
cp .env.example .env.local  # fill in API_URL and PUBLISHABLE_KEY, then restart `npm run dev`
```

- **Database** (`supabase/migrations`): `foods`, `scans`, `products` (Open Food Facts cache), `research` (cache), `rate_limits`.
  The public key can only read foods, scans and stats. Every write goes through an Edge Function, and the server works out the fibre score itself.
- **Edge Functions** (`supabase/functions`):
  - `scan`: records a barcode scan (Open Food Facts, cached 30 days) or a known food by id.
  - `scan-photo`: names the food in a photo with an AI model (Cloudflare Workers AI, Llama 4 Scout). Records nothing, because the app may cancel it when it spots a barcode. The photo is never stored.
  - `research`: PubMed papers on the food plus fibre and gut health. With an AI provider set, it turns them into three cited claims; without one, the strongest papers are shown. Cached per food.
- **Food data**: `supabase/seed.sql` holds 2,444 foods from UK CoFID 2021, built by `scripts/import_cofid.py` from the gov.uk spreadsheet (see the script for the fibre rules: AOAC fibre, or NSP × 1.3 where only NSP exists). Contains public sector information licensed under the Open Government Licence v3.0. Hosted: `npx supabase db push --include-seed`.
- **Keys**: copy `supabase/functions/.env.example` to `supabase/functions/.env` and add a free Cloudflare account ID and Workers AI token to turn on photos and AI summaries. (Mistral no longer has a free API plan.) Without it, photos show "Photo recognition is off for now".
- On Windows the local function server may not pick up edits: run `docker restart supabase_edge_runtime_fibremax`.
- Rate limits per caller (hashed IP): 60 scans per 10 min, 30 photos per hour, 20 new research lookups per hour.

## Scoring

- Bands follow UK/EU claims: under 3 g fibre per 100 g is low, 3 g+ is a source of fibre, 6 g+ is high.
- Score = grams of fibre per 100 g × 10, capped at 100.
- The lifetime score is the sum of every scan by everyone.

## Scanning rules

- The camera reads barcodes from the live feed automatically.
- When the shutter is pressed, the photo is checked for a barcode while it is sent for food recognition. If a barcode is found, the recognition request is cancelled and the barcode is used (`src/lib/scanFlow.ts`).

## Design system

- Tokens: `src/design/tokens.ts`, served as CSS custom properties by a small Vite plugin. Components use only `var(--…)` values.
- Components: `src/components/`.
- Living style guide: `/styleguide` (the info button on Home).
