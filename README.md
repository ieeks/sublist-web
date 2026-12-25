# Sublist Web

Personal subscription calendar as an installable web app. It looks and behaves like the
native iPhone app Sublist: a paper calendar to flip through, a yearly forecast by category
and one list to add, edit, pause and end subscriptions. Both share one Firestore document.

On the iPhone: open the page in Safari → Share → “Zum Home-Bildschirm”.

## Stack

- **Next.js 16** + TypeScript (App Router, static export), one page, plain CSS in `globals.css`
- **Firebase / Firestore** — single-document persistence, real-time sync
- Calendar sheet and page curl drawn on a canvas (`src/lib/paper.ts`), no animation library
- **lucide-react** for interface icons, **simple-icons** for logos: `scripts/icons.mjs` writes
  one file per logo before each build, so only logos in use are loaded
- **GitHub Actions** → GitHub Pages deploy

## Setup

```bash
npm install
cp .env.local.example .env.local
# fill in your Firebase project values in .env.local
npm run dev
```

Open `http://localhost:3000`.

### With invented data instead of the real database

Needs the Firebase CLI and Java. Nothing leaves the computer.

```bash
npm run emulator         # first terminal: local sign-in and database with invented data
npm run dev:emulator     # second terminal, or build:emulator followed by start
```

`npm start` serves the finished build at `http://localhost:3000/sublist-web/`. Offline start
and the installed app only work with a build, not with `npm run dev`.

## Environment Variables

Copy `.env.local.example` to `.env.local` and fill in the values from  
Firebase Console → Project Settings → Your apps:

```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_ALLOWED_UID=
```

In CI (GitHub Actions) these are injected from GitHub Repository Secrets — no `.env.local` needed there.

## Build

```bash
npm run build   # static export → out/
```

## Deploy

Push to `main`. The GitHub Actions workflow (`.github/workflows/deploy.yml`) builds and deploys to GitHub Pages automatically.

In GitHub → Settings → Pages → Source: **GitHub Actions**.

## GitHub Pages Notes

- `basePath` and `assetPrefix` switch to `/sublist-web` in production builds only.
- Local dev runs without prefix at `http://localhost:3000`.
- If you rename the repo, update `basePath`/`assetPrefix` in `next.config.ts`.

## Firestore access and owner login

**Never use public `allow read, write: if true` rules in production.**
The app stores personal data in `sublist/data`. The repository cannot prove which
rules are currently deployed in Firebase.

The app asks for a Google sign-in once `NEXT_PUBLIC_FIREBASE_ALLOWED_UID` is set and only
shows data to that account. The UID is not a password; access is enforced by the Firestore
rules, not by hiding it. See [the setup steps](docs/firebase-owner-setup.md).
Do not paste credentials or private financial exports into GitHub issues.

Signing out deletes the local copy of the data from the device.

## Data and reliability

- All state remains in `sublist/data`; no database restructuring is required.
- Every mutation reads the latest server document inside a Firestore transaction.
  Concurrent updates are retried. Conflicting changes to the same edited field
  are rejected; editing a remotely deleted subscription cannot recreate it.
- Editing is unlocked only after a confirmed server snapshot. Failed saves show an
  error, and the form stays open. Offline writes are deliberately not queued.
- Local-storage migration creates only a missing document, inside a transaction.
  An existing document (including an intentionally empty list) is never replaced.
  The old local copy is removed only after an actual successful migration.
- New subscriptions use random UUIDs, so names need not be unique.
- CSV import validates the whole file before writing, supports multiline fields,
  and only **adds** new IDs. Existing IDs are skipped, not updated. The interface
  confirms the operation and reports errors. CSV is not a full-fidelity backup
  of payment history; a separate history export remains available.
- Scheduled payments are **estimates**, not bank-confirmed transactions. Existing
  history amounts/currencies are preserved, new estimates are appended without an
  18-item cap, and new price changes affect future estimates. A `historyThrough`
  checkpoint prevents invented payments while paused/archived. Historical prices
  and pauses missing from old data cannot be reconstructed reliably.
- Paused subscriptions remain editable in the subscription list but are excluded
  from monthly totals, the dashboard and future calendar events.
- Billing dates retain the original start-day anchor across shorter months.
- An end date in the past stops the estimates at that day. Payments recorded before are kept.
- Without a connection the app starts from its own copy (`public/sw.js`) and says that it shows
  the last loaded state. Sums in another currency always name the date of their exchange rates.

## Verification

```bash
npm ci
npm test
npm run lint
npx tsc --noEmit
npm run build
```

The regression suite covers dates, validation, IDs, CSV, historical amounts,
pause/resume, conflicting edits, the calendar, end dates and logos. Pull requests run checks and a static build
with dummy Firebase configuration; deploy builds use the real repository secrets.
No automated test writes to the live Firestore database.

## Übergabe an Claude Code

See `CLAUDE_HANDOVER.md`.

## Review follow-up

- Save/validation/conflict feedback stays in the form and is not cleared by unrelated
  snapshots. Save buttons are disabled while a write is pending. Global notices can be dismissed.
- Existing subscriptions with invalid dates remain unchanged and editable; they are
  excluded from forecasts until corrected. Other subscriptions can still be saved.
- Legacy migration checks server existence before validating obsolete local data,
  records a completion marker, and preserves the local backup on skipped/invalid data.
- Start-date/cycle corrections do not backfill history before `historyThrough`; the
  form states this explicitly. Paused subscriptions do not show a next-payment date.
- Estimated document size warns above 850,000 bytes and blocks growth above 950,000
  bytes, leaving margin below Firestore's limit. No automatic truncation or deletion.
  Deletion uses stored data without generating additional history, and size-reducing
  writes remain possible even above the warning/safety margin. For a permanently
  large collection, separate history storage remains a future architecture decision.

Size calculation reference: https://firebase.google.com/docs/firestore/storage-size
