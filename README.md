# Mini Apty — DAP Extension

A Chrome Manifest V3 extension + Node.js (NestJS) backend for authoring and playing back in-app walkthroughs.

---

## Quick Start

### Prerequisites
- Node.js ≥ 18, pnpm ≥ 9
- Docker + Docker Compose (for containerised backend)

### 1. Install dependencies
```bash
pnpm i
```

### 2. Configure environment
```bash
cp packages/backend/.env.example packages/backend/.env
# Edit JWT_SECRET to a long random string
```

### 3a. Run backend locally
```bash
pnpm --filter backend dev
```

### 3b. Or run via Docker
```bash
docker compose up
```

### 4. Build the extension
```bash
pnpm --filter extension build
```

Load `packages/extension/dist/` as an **unpacked extension** in Chrome (`chrome://extensions` → Developer mode → Load unpacked).

---

## Architecture

```
mini-apty/
├── packages/
│   ├── backend/          # NestJS + Fastify + SQLite (Drizzle ORM)
│   │   ├── src/
│   │   │   ├── auth/     # JWT signup/login, Passport strategy
│   │   │   ├── walkthroughs/  # CRUD, owner-scoped
│   │   │   ├── db/       # Drizzle schema + DatabaseModule
│   │   │   └── common/   # Global exception filter
│   │   └── Dockerfile
│   └── extension/        # MV3 Chrome extension
│       ├── src/
│       │   ├── background/   # Service worker (keep-alive, relay)
│       │   ├── content/      # DOM recording + balloon player
│       │   ├── sidepanel/    # React UI (auth, list, record)
│       │   └── shared/       # Types, API client, selector engine
│       └── public/manifest.json
└── docker-compose.yml
```

---

## Element Targeting Strategy

**The problem:** `document.querySelector('div > div:nth-child(3)')` breaks on any re-render because positional selectors depend on DOM structure, which SPAs mutate constantly.

**Our approach — priority waterfall:**

| Priority | Strategy | Why it's stable |
|----------|----------|-----------------|
| 1 | `data-testid`, `data-cy`, `data-qa`, `id` | Authored attributes — devs rarely change these |
| 2 | `aria-label` + tag | Accessibility attributes are semantically meaningful |
| 3 | `name`, `placeholder`, `type` on inputs | Form fields are identified by their purpose |
| 4 | Text content + tag (textFallback) | Visible text is usually stable across re-renders |
| 5 | `nth-of-type` structural path (structuralFallback) | Last resort — fragile but always available |

At capture time, `buildSelector()` tries each strategy and picks the first one that **uniquely identifies** the element (verified with `querySelectorAll().length === 1`).

At playback time, `resolveSelector()` tries primary → textFallback → structuralFallback in order. If none match immediately, `waitForElement()` uses a **MutationObserver** to wait up to 10 seconds for the element to appear — handling lazy-loaded content and SPA route transitions.

**Trade-offs:**
- Text fallback can break if copy changes (e.g. i18n). Acceptable for a DAP tool where authors re-record when UI changes.
- We don't use XPath because it's even more structural than CSS selectors.
- A production system would also store the element's bounding box as a visual hint for a screenshot-based fallback.

---

## Network Failure Tolerance

The player degrades gracefully:
1. **Walkthrough data** is cached in `chrome.storage.local` after first load (`wt_cache:<origin>`).
2. **Progress** is persisted to `chrome.storage.local` after every step advance (`progress:<id>`), so a page refresh or navigation resumes from the correct step.
3. If the backend is unreachable, the list view shows cached walkthroughs with a visible "Offline" banner.
4. The API client classifies network errors as `errorType: 'network'` so the UI can show a specific message rather than a generic crash.

---

## No Host Page Clashes

The overlay (balloon + highlight ring) is rendered inside a **Shadow DOM** attached to a `<div id="__mini-apty-host__">` appended to `<html>`. This means:
- The host page's CSS cannot reach inside the shadow root.
- Our styles cannot leak out and affect the host page.
- We use `pointer-events: none` on the host element and only enable pointer events on the balloon itself.
- The highlight ring uses `outline` (not `border`) to avoid layout shifts.

---

## Auth & Authorization

- **401 Unauthorized** — no token, expired token, or user deleted.
- **403 Forbidden** — valid token but the resource belongs to a different user.
- The `WalkthroughsService.findOne()` method checks existence first (→ 404), then ownership (→ 403), never conflating the two.
- Passwords are hashed with bcrypt (cost factor 12). Login uses a constant-time comparison path even for unknown emails to prevent timing attacks.

---

## What I'd Do With More Time

1. **Selector confidence scoring** — record multiple selector candidates and pick the highest-confidence one at playback time using a scoring heuristic.
2. **Refresh token flow** — the current JWT is long-lived (7d). A short-lived access token + refresh token stored in `chrome.storage.session` would be more secure.
3. **Walkthrough versioning** — store a history of step edits so authors can roll back.
4. **E2E tests** — Playwright tests against a real Chrome instance with the extension loaded.
5. **Postgres option** — swap SQLite for Postgres in production via an env flag; Drizzle makes this a one-line change.
