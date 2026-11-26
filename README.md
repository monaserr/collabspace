# CollabSpace (React)

A React build of the CollabSpace team-workspace UI. It follows the Figma
"UI Design" frames and the CollabSpace API documentation.

## Requirements

- Node.js 22.22.2 or newer on the 22.x line (or 24.15+ / 26+). Check with `node --version`.
- npm 10+.

## Run it

Use a new, empty folder, unzip the package, then inside `app`:

```bash
npm ci
npm run dev      # dev server, usually http://localhost:5173
```

Production build:

```bash
npm ci
npm run build    # output in dist/
npx serve dist   # or: python3 -m http.server -d dist 8080
```

The app uses hash routing, so any static server works. Opening
`dist/index.html` straight from disk does not. A fresh browser session opens
on Sign In. No credentials are stored in this package: sign in with your own
CollabSpace account (or register on the Sign Up page).

## How it works

- Every page calls the CollabSpace API with `Authorization: Bearer <token>`.
  There is no sample data. Loading, error and empty states are shown as they
  are, and a failed call never falls back to made-up content.
- "Remember Me" is client-side: unchecked drops the token when the browser
  session ends. It does not change how long the server accepts the token.
- Meeting room: AI summary (view, generate with an optional transcript, edit, create tasks from action items), personal notes and threaded comments (add, edit, delete) use the `/meetings/{id}/summary|notes|comments` endpoints.
- Paginated lists (`/projects`, profile tasks and files) follow `meta.last_page`.

## Code layout

```
src/api/         fetch client and one function per endpoint, plus response mapping
src/components/  TopNav, Dropdown, Modals, Charts, Toast, shared bits
src/pages/       one file per route; each starts with a note on the frame it follows
src/styles/      design tokens
test/            browser checks (see below)
```

## Known limits

Data the API contract has no field for (checked against the API documentation):
- Time-series data: the monthly/yearly charts show real category counts instead of curves. The reports `chart` field is an untyped array with no documented shape.
- "From last month" trend lines.
- Per-member and per-task progress (tasks carry a status, not a percentage), so task rows show "progress n/a".
- Chat direct-message rows and previews.
- Meeting recordings, thumbnails and transcript or speaker rows. A transcript exists only as an optional input to summary generation.
- File attachments for Ask AI (the endpoint takes a text query and an optional `project_id`, set from the "+" menu).

Fields the API has but the test accounts return empty:
- User photos: `avatar_url` is shown when it is set. Accounts with no value show initials. This is a missing value, not a missing field.

Client-side choices (not an API limit):
- "Sign With Google" shows a notice, because the Google sign-in setup on the backend was incomplete when checked.
- Only English is implemented in the language menu. The other entries say so. Translation is not provided by the app, and the API does not need to supply it.
- Visual fidelity is close to the Figma frames, not pixel-perfect. Known differences: the Ask AI prompt uses Inter instead of the frame's typeface, the Tasks search field and filter pill styling differ slightly, and dashboard meeting dates use ISO format.

## Verification

- `test/e2e-*.mjs` are browser-driven checks (real clicks, typing, file inputs).
  They run against a local mock API on port 8480 (not included in this
  repository). They need: that mock, the dev server
  (`npm run dev -- --port 5199`) and Chrome started with
  `--remote-debugging-port=9228`. Restart the mock between runs.
  They prove behavior against the mock only.
- Against the real backend only these were checked: sign-in with the
  documented Project Manager account and a read-only `GET /projects`.
  Create, edit, upload and send actions were not run live.
