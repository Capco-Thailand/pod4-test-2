---
title: 'Browse, rent, and return movies'
type: feature
ticket: ''
created: '2026-12-02'
status: built
baseline_revision: 'c1931848835f5bbf4dbf65e84abe477de612eeef'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['docs/CODING_STANDARD.md', 'design/DESIGN.md', 'design/EXPERIENCE.md']
warnings: []
deferred: []
---

**Ticket:** docs/tickets/fr-01-rent-and-return-movies.md

<intent-contract>

## Intent

**Problem:** The accepted FR-01 journey has an approved prototype and no runnable application.

**Approach:** Implement the catalog and rentals views in React and make Fastify the sole writer of local JSON rental data. Use the full route because the API, UI, and verification exceed 100 lines.

## Boundaries & Constraints

**Always:** One demo renter, synthetic catalog, one API process, English UI, approved design tokens. Serialize mutations and atomically publish saved state. Announce success only after saving and refresh state before allowing a retry.

**Never:** Accounts, payments, streaming, due dates, catalog administration, public deployment, or GitHub mutations.

## I/O & Edge-Case Matrix

| Scenario | Input or state | Observable result |
| --- | --- | --- |
| Conflicting rents | Two POST requests for one available movie | One 201 and one 409, with one rental in a subsequent GET |
| Repeat return | Old rental ID after the movie is rented again | Return stays harmless and the newer rental remains open |
| Save failure | Temporary file write or replacement fails | 503, prior state still readable and present after restart |

</intent-contract>

## Code Map

- `design/global.css` and `design/theme.css` provide layout and tokens. Reuse both.
- `design/page/movie-rental.html` and `design/EXPERIENCE.md` provide markup and interaction references. The preview's session storage is prototype data.
- `apps/api/` and `apps/web/` are new. The ADR defines the persistence boundary.

## Tasks & Acceptance

**Execution**

- [x] `package.json`, `apps/web/vite.config.js` and `.gitignore` — add local tooling, a same-origin API proxy and runtime ignores.
- [x] `apps/api/rentals.test.js`, `apps/api/server.js`, `apps/api/store.js`, `apps/api/catalog.json` — start with API contract tests, then implement boundary validation, rental rules and atomic persistence.
- [x] `tests/movie-rental.spec.js`, `playwright.config.js`, `apps/web/index.html`, `apps/web/src/App.jsx` — start with a browser lifecycle scenario, then implement both views and recovery, keyboard and viewport behavior. Capture Playwright evidence and compare with the reviewed mockup.
- [x] `README.md` and `docs/TESTING_STANDARD.md` — document run commands, reset, and verification evidence.

**Acceptance Criteria**

- AC-1. Given seeded, delayed, empty or failed API reads, when Catalog opens, then it displays titles and textual availability or the appropriate loading, empty, or retry state.
- AC-2. Given an available movie, when a renter rents it, then Catalog marks it Rented and Active Rentals shows it once. Concurrent API requests yield one rental.
- AC-3. Given a saved rental, when the page reloads or the API restarts, then the rental remains visible. With no rentals, Active Rentals links to Catalog.
- AC-4. Given an active rental, when it is returned, then it disappears from Active Rentals and becomes Available. A repeated return preserves current state.
- AC-5. Given a failing save, when the renter acts, then the API preserves the last persisted state and the browser reports failure, waits for a fresh read before allowing another action, and confirms only a successful save.
- AC-6. Given 320 px or desktop width, when a renter uses the keyboard, then focus is visible, view changes and rent/return work, status is textual and the screen has no horizontal overflow.

## Run Constraints

Scheduler-owned checkout. Keep all edits uncommitted and unstaged. Keep publishing and GitHub mutations out of scope. Workspace writes and network commands may need auto-reviewed escalation. Use the approved test seams in this plan for the unattended run. Record verification as it happens.

## Implementation Notes

- Implemented the seeded Fastify API, serialized atomic JSON storage, and React Catalog and Active rentals views using the approved CSS.
- API tests first failed with missing-route 404s. The first browser lifecycle test failed on the missing Catalog heading. After implementation, all five HTTP cases and six Chromium cases passed, including mockup comparisons and save recovery. The full HTML report is at [playwright-report/index.html](../playwright-report/index.html).
- Parent verification reran all five npm checks. The matrix scenarios passed in the concurrent rent, repeat return, and blocked sibling write tests. The review diff includes tracked and untracked changes with the index unchanged.

## Plan Change Log

## Review Triage Log

### 2026-12-02 — Review pass
- verdicts: 6 findings — high 0, medium 2, low 4, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` A stale Return could claim success while a newer rental remained open. The UI reports the newer rental from the confirmed snapshot. The browser regression passed.
  - `[low]` `[patch]` A conflict or failed save could prompt an unavailable retry. Conflict text names the already rented title, and retry guidance depends on the refreshed action. Both browser cases passed.
  - `[low]` `[patch]` A fixed accessible name hid pending progress. The button name includes its current action and movie title. The pending-state browser assertions passed.
  - `[medium]` `[patch]` Vite served a file from the API tree. The local check returned 200 before the patch. The restricted directory allowlist returned 403 in the regression and allowed the full workflow.
  - `[low]` `[patch]` Verification omitted rejected refresh and atomic replacement failure. The browser now exercises rejected refresh followed by a successful explicit Retry. A Windows file lock independently verified the failed replacement and recovery.
  - `[low]` `[patch]` The project policy looks for the ticket link under `docs/implementation-plan/`. The linked handover now occupies that path and points to this plan.

## Design Notes

Use unique rental IDs per successful rent so retries for an older rental cannot return a newer one. Both views render a shared confirmed snapshot. Use a serialized mutation queue and atomic sibling-file replacement. Verify from HTTP and the real browser. Use a blocked filesystem write to prove persistence and controlled HTTP delays to make UI intermediate states observable.

## Verification

- `npm test` checks the HTTP contract, concurrency, restart, repetition, rejected inputs, and write failure.
- `npm run test:e2e` verifies the user-facing flow, keyboard and responsive behavior, and recovery against the local app. Save the HTML report with screenshots.
- `npm run build`, `npm run lint`, and `npm run typecheck` verify production assets and source checks.

## Auto Run Result

Status: built

Implemented the seeded Catalog and Active rentals views for one demo renter. Fastify serializes rent and return requests and atomically saves rental state. The UI uses the confirmed state for status and requires a fresh read after failure.

### Changed files

- `apps/api/catalog.json` seeds three synthetic titles.
- `apps/api/server.js` serves and validates the local API.
- `apps/api/rental-rules.js` enforces one active rental per title and handles repeated returns.
- `apps/api/store.js` loads, serializes, and saves JSON state.
- `apps/api/rentals.test.js` verifies HTTP behavior and storage failure.
- `apps/web/index.html` and `apps/web/src/App.jsx` deliver the approved responsive rental views.
- `apps/web/vite.config.js` builds the UI, proxies the API, and restricts development filesystem access.
- `tests/movie-rental.spec.js` and `playwright.config.js` cover browser workflows and retain visual evidence.
- `package.json`, `package-lock.json`, `eslint.config.js`, and `tsconfig.json` define reproducible tooling and checks.
- `.gitignore` keeps runtime data and generated output out of Git.
- `README.md`, `docs/TESTING_STANDARD.md`, and `docs/implementation-plan/fr-01-rent-and-return-movies.md` document setup, traceability, and handover.

### Review and verification

Quick review patched 2 medium and 4 low findings. Zero findings deferred or rejected. Follow-up review recommended: false. The full rerun passed and the patched findings have direct evidence.

- `npm test` passed 5 of 5 HTTP tests. The concurrent-rent, repeated-return, and failed-write matrix checks passed.
- `npm run test:e2e` passed 10 of 10 Chromium tests. The HTML report includes both view comparisons at 320 px and 1280 px, keyboard navigation, failure recovery, and review regressions. [Complete Playwright report](../playwright-report/index.html)
- `npm run build`, `npm run lint`, and `npm run typecheck` passed.
- A separate Chromium check replaced the API process, reloaded Active rentals, and confirmed the same rental appeared once. An isolated Windows file lock forced a replacement failure and verified HTTP 503, preserved state after reopen, temporary-file cleanup, and a successful retry.
- Acceptance coverage and test results are in the [testing guide](../docs/TESTING_STANDARD.md#fr-01-acceptance-coverage).

No unresolved verification gaps within the one-process local demo. The verified edits are unstaged and uncommitted at baseline `c1931848835f5bbf4dbf65e84abe477de612eeef`. GitHub and hosted CI were outside this run.
