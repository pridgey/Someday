# Someday

A calm wishlist and savings planner for the things you actually want.

Someday turns a list of planned purchases into a loose monthly route: what you can set aside, what comes first, when each thing becomes possible, and how much you would need to save to hit the dates you care about.

The app is local-first. It works immediately with browser storage, and optionally syncs to your own PocketBase / PocketHost instance.

![Someday dashboard](screenshots/dashboard.png)

## What it does

- **Wishlist** — add anything you plan to buy with a price, category, priority, target month, link, and notes.
- **Savings ledger** — log contributions toward each item, with dates and notes. Edit or remove a record at any time.
- **Loose monthly plan** — choose a monthly amount and one of three pacing styles:
  - *Priority first* — focus on the things that matter most, one at a time.
  - *Deadlines first* — give items with target dates the head start.
  - *Even it out* — spread each month proportionally across everything.
- **Purchase timeline** — see the month each item is expected to be covered.
- **Target-date math** — see the monthly amount needed to meet all target dates, and which items fall behind.
- **Finish-by solver** — pick a month and see the monthly amount required to clear the whole list by then.
- **Ready-to-buy state** — items become "ready" when contributions cover their price.
- **Bought history** — mark things as bought, reopen them, and see past purchases.
- **Optional PocketBase sync** — sign in to your own instance and copy a local list up. Password is never stored by Someday.
- **Export / import** — full JSON backup of items, savings history, and preferences.
- **Responsive design** — desktop sidebar and a mobile bottom navigation; keyboard shortcut `N` opens the add panel.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL Vite prints (normally `http://localhost:5173`).

Production build:

```bash
npm run build
npm run preview
```

The output is a static SPA in `dist/`. `public/_redirects` and `vercel.json` provide the usual SPA fallbacks for Netlify/Vercel-style hosts.

## Connect PocketBase / PocketHost

Someday talks directly to PocketBase from the browser. You need PocketBase **0.23 or newer** and the three collections below.

### 1. Create the collections

The fastest route is the included setup script. Find your superuser email/password in the PocketHost dashboard, then:

```bash
PB_URL=https://your-instance.pockethost.io \
PB_ADMIN_EMAIL=you@example.com \
PB_ADMIN_PASSWORD=your-admin-password \
npm run setup:pocketbase
```

Or copy `.env.example` to `.env`, fill in the values, and run `npm run setup:pocketbase`. The script only reads the credentials into memory, authenticates as a superuser, and imports `pocketbase/collections.json`.

If you prefer the dashboard, open **PocketBase Admin → Settings → Import collections** and import `pocketbase/collections.json` (use the API import shape). The setup script is the tested path.

### 2. Connect from the app

1. Open **Settings → PocketBase sync**.
2. Enter the instance URL.
3. Create an account or sign in with an existing PocketBase user.
4. If this is a brand new cloud list and you already have items locally, Someday offers to copy them up.

The session token is kept in browser storage by the PocketBase SDK. The password itself is never saved.

### Collections and ownership

| Collection | Purpose |
| --- | --- |
| `someday_items` | Wishlist items and bought state |
| `someday_savings` | Contribution ledger, linked to an item |
| `someday_settings` | Name, currency, monthly budget, pacing strategy |

Every collection has a `user` relation and these API rules:

```text
@request.auth.id != "" && user = @request.auth.id
```

applied to list, view, create, update, and delete. Each account can only see and change its own rows.

> **Upgrading an early setup:** if you created the collections before this schema was finalized, make sure each base collection has `created` and `updated` autodate fields. They are needed for stable sorting and sync.

### Tested against

- PocketBase `0.40.6` (local integration test)
- PocketBase JS SDK `0.25.2`
- Browser signup → local import → CRUD → reload persistence was verified end-to-end.

## Data model

Amounts are stored as integer cents inside the React app. PocketBase numbers store major units (for example `2499` for `$2,499`). The adapter converts at the boundary.

```ts
Item {
  id, name, price, category, priority: 'high' | 'medium' | 'low',
  targetMonth: 'YYYY-MM' | null, url, notes,
  status: 'planned' | 'purchased', purchasedOn, createdAt, updatedAt
}

Saving {
  id, itemId, amount, date: 'YYYY-MM-DD', note, createdAt
}

Settings {
  name, currency, monthlyBudget, strategy: 'priority' | 'deadline' | 'balanced'
}
```

### Planner math

- `monthsAvailable(target)` counts inclusive months, so a target later this month leaves one deposit; next month leaves two.
- Priority and deadline plans simulate month-by-month allocation at the chosen budget.
- Balanced plans allocate each month's budget proportionally to remaining cost, using integer cents.
- The target-date minimum is not a simple sum (staggered deadlines share the same monthly budget). It is found with a binary search over candidate monthly budgets, simulating the selected strategy each time and checking every dated item. The result is the lowest budget that keeps all target dates.
- The finish-by solver = `ceil(totalRemaining / monthsAvailable(chosenMonth))`.

Savings are associated with an item. Marking an item bought removes it from the open wishlist and plan; the old contribution records remain in Activity as history.

## Local storage keys

- `someday.items.v1`
- `someday.savings.v1`
- `someday.settings.v1`
- `someday.pb.url`
- PocketBase SDK auth store key

Local data is not touched when you connect to the cloud; it remains available after disconnecting. Use **Export** before resetting.

## Stack

- React 19 + TypeScript + Vite
- React Router
- PocketBase JS SDK
- Lucide icons
- Locally bundled Manrope and Newsreader variable fonts
- Hand-written responsive CSS

## Project layout

```text
src/
  components/       shared UI, forms, sheet/dialog primitives
  context/          app data, UI sheets, toasts
  lib/              PocketBase adapter, planner, dates, money, storage
  pages/            Overview, Wishlist, Plan, Activity, Settings
  styles.css        design system and responsive layout
pocketbase/
  collections.json  importable PocketBase schema
scripts/
  setup-pocketbase.mjs
```

## Notes

- Currency switching changes formatting only; it does not convert existing amounts.
- Someday does not do bank connections, automatic transfers, or financial advice. It is a plan and a ledger.
- The app is a static client. There is no Someday server and no analytics.
