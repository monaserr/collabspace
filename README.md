# Collabspace

A React front end for **CollabSpace**, a team collaboration platform: projects, tasks, chats, meetings with AI summaries, reports and an Ask AI assistant. It talks to the real CollabSpace REST API and shows real data only.

- Live site: https://collabspace-xi.vercel.app
- Built for the Huma Volve React competition.

## Features

- **Auth**: sign in and sign up. "Remember Me" keeps the session token across browser restarts, otherwise it is dropped when the browser session ends. "Sign With Google" shows a notice, because the backend's Google sign-in setup was incomplete when checked.
- **Dashboard**: projects, tasks and meetings at a glance.
- **Projects**: list, details, tasks board and team, project files.
- **Tasks**: your tasks with status and filters.
- **Chats**: project channels. Direct messages are shown as unavailable, because the server only provides project chat.
- **Meetings and meeting room**: AI summary (view, generate with an optional transcript, edit, create tasks from action items), personal notes, and threaded comments (add, edit, delete).
- **Reports**: charts from real category counts and a "Submit a detailed report" form.
- **Ask AI**: asks the AI endpoint a text question, optionally scoped to one project from the "+" menu.
- **Profile and Settings**.
- **Responsive**: built and checked for phone widths (about 360 to 412 px) and desktop.

Controls that the API cannot support are disabled or say "not available". The app does not fill gaps with sample data.

## Tech stack

React 19, React Router 7 (hash routing), Vite 8, lucide-react icons, plain CSS. No UI framework.

## Run it locally

Requirements: Node.js 22.22.2 or newer on the 22.x line (or 24.15+), and npm 10+.

```bash
npm ci
npm run dev      # dev server, usually http://localhost:5173
```

Production build:

```bash
npm run build    # output in dist/
npm run preview  # serve the build locally
```

Lint: `npm run lint`.

The app uses hash routing, so any static host works. Opening `dist/index.html` straight from disk does not. A fresh browser session opens on Sign In. You need your own CollabSpace account: no credentials are stored in this repository, and there is no sample-data mode.

## Configuration

There are no `.env` files. The app calls the CollabSpace API at `https://collabspace.huma-volve.com/api/v1`. In development builds only, the API base can be overridden through browser local storage, which is how the tests point at a mock server.

## Deployment

The site is deployed on Vercel from the `main` branch. `vercel.json` sets the response headers listed below.

## Security notes

These are measures in the code. They reduce risk but are not a guarantee, and no formal security audit has been done.

- The session token is sent as a Bearer header on API calls and is kept in browser storage on the client.
- Server-supplied links are rendered as clickable only when they are `http` or `https`. `javascript:` and `data:` links are never turned into hrefs (`src/api/safeUrl.js`, with a unit test).
- Production builds include a Content-Security-Policy meta tag and a no-referrer policy.
- `vercel.json` adds `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, a `Permissions-Policy` that turns off camera, microphone and geolocation, and `Cross-Origin-Opener-Policy: same-origin`.
- No secrets, tokens or credentials are committed to this repository.
- Server errors are shown as they are. A failed call never falls back to made-up content.

## Project layout

```
src/api/         fetch client, one function per endpoint, response mapping
src/components/  top navigation, dropdowns, modals, charts, toasts, shared pieces
src/pages/       one file per route
src/styles/      design tokens
test/            browser checks
public/          favicon and static assets
```

## Known limits

Things the API has no field for, so the app does not show them:

- Time-series data. Monthly and yearly charts show real category counts instead of curves.
- "From last month" trend lines.
- Per-member and per-task progress. Tasks carry a status, not a percentage, so task rows show "progress n/a".
- Direct-message rows and previews.
- Meeting recordings, thumbnails and transcript or speaker rows.
- File attachments for Ask AI. It takes text and an optional project.

Other limits:

- User photos appear when the account has an `avatar_url`. Otherwise initials are shown.
- Only English is implemented in the language menu. The other entries say so.
- Visual fidelity is close to the Figma frames, not pixel-perfect.

## Testing

`test/e2e-*.mjs` are browser-driven checks (real clicks, typing and file inputs) that run against a local mock API on port 8480. The mock is not part of this repository. They need that mock, the dev server (`npm run dev -- --port 5199`) and Chrome started with `--remote-debugging-port=9228`. They show behavior against the mock only.

Against the real backend only these were checked: sign-in with the documented Project Manager account and a read-only `GET /projects`. Create, edit, upload and send actions were not run against the live backend.

`node test/unit-safeurl.mjs` checks the link filter.
