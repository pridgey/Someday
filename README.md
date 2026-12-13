# Someday

Everything you want someday, and an easy answer when people ask.

Someday keeps one calm list of the things you want. Send a **gift link** for birthdays and holidays — people see where to buy each thing and can say what they're getting, without you ever seeing it. For the things you'll buy yourself, a gentle **savings plan** works out what comes first and when.

![Someday home](screenshots/home.png)

## What it does

**Lists and wants**
- Sort wants into lists of your own (Kitchen, Books, Outdoors…). Every item lives in exactly one list.
- Each item has a price, priority (Really want / Want / Nice to have), a photo (upload or image URL), any number of **where to buy** links, details for gift givers, and private notes.
- Store links are labelled automatically (Amazon, Micro Center, Best Buy, REI and about 30 more; anything else shows its domain).
- **Keep private** keeps an item off every gift link.

**Gift links**
- A three-step wizard: choose lists, choose a price limit, add a title. It never shows the resulting items, so you can't spoil the surprise.
- The link looks like `/u/k7q2m9x4p1ve?lists=kitchen,books&max=50&title=Birthday`. The key is random per account; the filters live in the URL.
- The public page shows your first name, each item's photo, details and store buttons. Items with no links get quick searches at Amazon, Target, Walmart, Best Buy and Google Shopping.
- Givers tap **I'm getting this** (optionally with their name). Other givers see it's taken; you never do. The giver can undo from the same browser.
- Marking something bought or received clears its claim. **Reset gift links** in Settings stops every link you've sent.

**Savings**
- Switch on **Saving for this** for the things you'll buy yourself. Only those go into the plan.
- Set a monthly amount and a pacing style (priority first, deadlines first, or even it out). See when each thing is covered, what your target dates need, and what it takes to have it all by a chosen month.
- Log contributions in the savings ledger.

**Account**
- Sign up with email and password. Data lives in PocketBase and syncs live across tabs and devices.
- Export and import a JSON backup. Lists from Someday 1.x (stored in the browser) can be brought over on first sign-in.

| | |
| --- | --- |
| ![Wants](screenshots/wants.png) | ![Add an item](screenshots/item-sheet.png) |
| ![Gift link wizard](screenshots/gift-wizard.png) | ![Public gift page](screenshots/gift-page.png) |
| ![Savings](screenshots/savings.png) | ![Landing page](screenshots/landing.png) |

<p>
  <img src="screenshots/mobile-home.png" width="260" alt="Home on mobile">
  <img src="screenshots/mobile-wants.png" width="260" alt="Wants on mobile">
  <img src="screenshots/mobile-gift-page.png" width="260" alt="Gift page on mobile">
</p>

## Run locally

```bash
npm install
npm run pb        # local PocketBase on http://127.0.0.1:8190 with this repo's migrations and hooks
```

In a second terminal:

```bash
echo 'VITE_PB_URL=http://127.0.0.1:8190' > .env.local
npm run dev
```

Without `VITE_PB_URL` the app talks to the hosted backend at `https://someday.pockethost.io`.

`npm run pb` downloads PocketBase 0.40.6 into `.pb/` on first run. Override with `PB_VERSION`, `PB_PORT` or `PB_DATA` (data directory, default `.pb/data`). Open `http://127.0.0.1:8190/_/` to create a local superuser.

| Command | Does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check and build the static app into `dist/` |
| `npm run check` | Type-check only |
| `npm run test:backend` | Boots a throwaway PocketBase and runs the integration test (upgrade from 1.x, access rules, gift page, claims) |
| `npm run deploy:backend:check` | Dry run of the backend deploy |
| `npm run deploy:backend` | Deploy the backend and restart the instance |

## Backend

Everything server-side lives in `pocketbase/` and runs inside PocketBase. There is no other server.

```text
pocketbase/
  pb_migrations/
    1765500000_someday_baseline.js   1.x collections, created only if missing
    1765500100_someday_v2.js         lists, new item fields, claims, rules, rate limit, 1.x backfill
  pb_hooks/
    someday.pb.js                    public gift routes and record hooks
    someday_lib.js                   shared helpers
```

### Collections

| Collection | Holds | Access |
| --- | --- | --- |
| `users` | Account, first name, `share_key` | Own record only |
| `someday_lists` | Name and URL slug | Owner only |
| `someday_items` | Wants: list, price, links, photo, details, notes, saving/private flags, status | Owner only; an item's list must belong to the same user |
| `someday_savings` | Contributions toward an item | Owner only |
| `someday_settings` | Currency, monthly amount, pacing style | Owner only |
| `someday_claims` | Who's getting what, plus a hashed undo token | **No API access at all.** Only the hooks below read or write it |

Owner rules are `@request.auth.id != "" && user = @request.auth.id`, and updates can't move a record to another user.

### Public routes

| Route | Does |
| --- | --- |
| `GET /api/someday/u/{key}?lists=&max=` | First name, currency and matching items: planned, not private, whitelisted fields only, with `claimed` / `claimedBy` / `claimedByYou` |
| `POST /api/someday/u/{key}/claims` | `{ itemId, name }` → `{ token }`. 409 if someone already has it |
| `DELETE /api/someday/u/{key}/claims/{itemId}` | Undo, with the `X-Someday-Claim-Token` header |

Responses are `no-store` and `noindex`. `/api/someday/` is rate-limited to 60 requests a minute per client; PocketBase's default limits also apply.

Hooks also create a **General** list for each new account, and delete an item's claim once it's no longer planned.

### Deploying

The instance is linked in `pocketbase/.pocketbase/remotes.json`. With the [PocketHost CLI](https://pockethost.io) logged in:

```bash
npm run deploy:backend:check   # always look first: deploy removes remote files that aren't in pocketbase/
npm run deploy:backend
```

Migrations run on restart. Upgrading from 1.x moves every existing item into a **General** list, turns its `url` into a store link, and switches on saving so the old plan carries over.

The frontend is a static SPA (`dist/`). `public/_redirects` and `vercel.json` send every path to `index.html`, which the `/app/…` and `/u/…` routes need.

## Data model (app side)

Amounts are integer cents in the app and major units in PocketBase (`2499` = $2,499); `src/lib/pocketbase.ts` converts at the boundary.

```ts
List   { id, name, slug, createdAt }
Item   { id, listId, name, price, category, priority, targetMonth, links[], details, notes,
         image, imageUrl, saving, private, status: 'planned' | 'purchased' | 'received',
         purchasedOn, createdAt, updatedAt }
Saving { id, itemId, amount, date, note, createdAt }
```

### Planner math

- Only open items with **Saving for this** switched on are planned.
- `monthsAvailable(target)` counts inclusive months, so a target later this month leaves one deposit.
- Priority and deadline plans simulate month-by-month allocation; even-it-out splits each month proportionally, in whole cents.
- The monthly amount needed for all target dates is found by binary search over budgets, simulating the chosen strategy each time.
- "Have it all by" = `ceil(remaining / monthsAvailable(month))`.

## Project layout

```text
src/
  components/   shell, item and savings forms, dialogs, ledger
  context/      auth, app data (with realtime), UI sheets, toasts
  lib/          PocketBase adapter, public gift API, gift links, stores, planner, dates, money
  pages/        Home, Wants, Savings, gift link wizard, Settings
  pages/public/ landing, sign in / sign up / reset, gift page
  styles.css    design system and responsive layout
docs/redesign.md  the 2.0 spec
```

## Notes

- Password reset emails need SMTP set up on the PocketBase instance.
- Currency changes formatting only; amounts aren't converted.
- No analytics, no ads, no affiliate links. Fonts are bundled locally; the only network calls go to your PocketBase instance and to images you link.
- Someday doesn't connect to banks or move money. It's a plan and a ledger.

Stack: React 19, TypeScript, Vite, React Router, PocketBase JS SDK, Lucide icons, hand-written CSS.
