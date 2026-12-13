# Someday 2.0 — redesign spec

Status: **draft v4 for approval** · 2026-12-12

## 1. The idea

Someday is one place to track the things you want, organised into **lists** you create, such as Kitchen, Books or Camping. Each item is in exactly one list.

Two things grow out of that:

- **Save for it:** the existing savings planner, for items you've flagged.
- **Gift links:** a short wizard builds a link such as "Christmas · Kitchen + Books · under $50". People who open it see your matching wants, where to buy each one, and can mark "I'm getting this" so nobody doubles up.

The app **never shows you what a gift link contains or what was claimed**. If you open your own link, you'll see it.

Accounts are required, on `https://someday.pockethost.io`. Local-only mode and the custom PocketBase URL setting are removed.

## 2. Screens

| Route | Screen |
| --- | --- |
| `/` | Landing page (signed in → `/app`) |
| `/login`, `/signup`, `/reset` | Auth |
| `/app` | Home: savings summary (or an invite to start saving), your lists as tiles, a gift link tile, recently added, recent savings |
| `/app/lists/:id` | One list's items (also "All wants") with search and simple filters |
| `/app/savings` | Plan and ledger, for items flagged "saving for this". The old `/app/plan` and `/app/activity` redirect here. |
| `/app/share` | Gift link wizard |
| `/app/settings` | Name, currency, monthly set-aside, regenerate share key, export, account |
| `/u/:key` | **Public gift page** (no account) |

**Item sheet fields:** name, price, list, priority (Really want / Want / Nice to have), photo or image URL, **where to buy** (zero or more links), details for givers ("size M, green"), private notes, plus two switches: **Saving for this** (which reveals the target month) and **Keep private** (never on any gift link).

## 3. Gift links

### Wizard (three steps, none of them showing items)

1. **Lists.** "All my lists" is ticked by default and leaves `lists` off the URL, so lists made later are included too. Untick it to pick specific lists.
2. **Price.** Choose Any, Under $25, Under $50 or Under $100, or set a custom maximum.
3. **Link.** Add an optional title ("Christmas", or one of the suggestions), check the one-line summary ("Christmas · Kitchen and Books · under $50") and press **Copy link**, or use the share sheet on mobile.

The only feedback is a warning if the choices match nothing ("This link would show an empty page").

### URL

```
/u/k7q2m9x4p1ve?lists=kitchen,books&max=50&title=Christmas
```

`k7q2m9x4p1ve` is the owner's random **share key**. Regenerating it in Settings breaks every link already sent. The filters in the query string are only a convenience; the **Keep private** switch is what keeps an item off public pages.

### Public page

- The header reads "**Taylor's** wants · Christmas", using the account name.
- Each item card shows a photo, name, price and details, then:
  - **Buy links**: each saved link appears as a button labelled from its domain (amazon.com → *Amazon*, microcenter.com → *Micro Center*, anything else → the bare domain).
  - **If there are no links**: "Search for it at" Amazon · Target · Walmart · Best Buy · Google Shopping. Each one opens that store's search for the item name.
  - **I'm getting this**: asks for an optional name, then shows "You're getting this · Undo". Items someone else claimed are dimmed ("Aunt Sam's getting this", or "Someone's getting this" with no name) and move to the bottom.
- Price chips (Everything, Under $25, $25–$75, $75+) appear when the items span more than one band.
- When the signed-in owner opens their own link, a spoiler warning comes first: "Back to my list" or "Show me anyway".
- A replaced or unknown key shows "This link isn't active."
- Mobile-first, `noindex`.

### Claims

- One claim per item, shared across all links.
- A claim ends when the claimer undoes it, or when you mark the item bought or received.
- Claims are stored where only the server can read them. No API rule lets the owner (or anyone) read them directly.
- Undo works from the browser that made the claim: the server returns a token, which the page keeps in `localStorage`. Only a hash of the token is stored.

## 4. Data (PocketBase)

The existing collections are kept, and fields are added. Owner data keeps the rule `user = @request.auth.id`.

| Collection | Changes |
| --- | --- |
| `users` | Adds `share_key` (random, unique, hidden). The existing `name` field is shown on the public page. |
| `someday_lists` | **New**: `user`, `name`, `slug`. Each account gets a "General" list on sign-up. Deleting a list asks where to move its items. |
| `someday_items` | Adds `list` (single, required), `links` (json: string[], replacing `url`), `details`, `image` (file), `image_url`, `saving` (bool), `private` (bool). `status` gains `received`. |
| `someday_savings`, `someday_settings` | Unchanged |
| `someday_claims` | **New**: `item` (unique), `name`, `token_hash`. All API rules locked. |

## 5. Server code

One hooks file, `pocketbase/pb_hooks/someday.pb.js`:

- `GET /api/someday/u/{key}`: applies the filters and returns the owner's first name, the currency, and public-safe item fields (never `notes`), plus claimed flags.
- `POST /api/someday/u/{key}/claims` and `DELETE …/claims/{itemId}`: claim and undo. Undo needs the token that the claimer's browser stored.
- When an item becomes bought or received, its claim is deleted.

## 6. Build order

1. **Backend**: migrations and hooks, tested against a local PocketBase by a script covering sign-up → items → public GET → private items hidden → claim, undo and duplicate claims → claim cleared on received.
2. **Accounts**: auth pages, the fixed backend, live sync between devices, and a one-time import of 1.x browser data into General.
3. **Lists and items**: the new fields, photos and buy links.
4. **Gift link wizard and public page.**
5. **Savings**: Plan and Activity merged, covering flagged items only.
6. **Landing page**, README and screenshots.

## 7. Later

Group chip-in for big items. Pasting a store URL to fill in the name, price and photo. Google sign-in. Installing as an app (PWA).
