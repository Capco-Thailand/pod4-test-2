---
title: 'FR-03 Prevent overlapping API starts from overwriting rental state'
type: bugfix
ticket: ''
created: '2026-12-02'
status: ready-for-dev
baseline_revision: '612aa23a8052b67008cea9d6a38c7757e9ddfcfc'
route: full
route_source: auto
risk: high
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context: ['docs/TICKETING.md', 'docs/TESTING_STANDARD.md', 'docs/adr/0001-movie-rental-stack.md']
warnings: [oversized]
deferred: []
---

# FR-03 Prevent overlapping API starts from overwriting rental state

**Ticket:** docs/tickets/fr-03-prevent-rental-state-overwrite.md

[GitHub Issue #10](https://github.com/Capco-Thailand/pod4-test-2/issues/10)

<frozen-after-approval>
<intent-contract>

## Intent

**Problem:** Two API instances can load independent snapshots of the same rental file. Either can acknowledge a write that the other later overwrites.

**Approach:** Give one live API instance exclusive ownership of a rental file before it loads state. Hold ownership through the last in-flight write and release it after clean shutdown.

## Boundaries & Constraints

**Always:** Preserve the single API process deployment model, rental JSON format, existing HTTP behavior, per-owner write queue, and atomic save. Use a local filesystem mechanism that works across Node processes on Windows.

**Never:** Change rental rules, support shared multi-instance hosting, or take ownership automatically from an existing lock based on its age or a guessed process state.

## I/O & Edge-Case Matrix

| Scenario | Given | When | Then |
|---|---|---|---|
| Competing starts | Two instances target the same store | They start concurrently or one starts while the other is serving | Exactly one can own the store. The loser rejects startup before exposing rental routes, with an error naming the file and telling the operator to stop the owning instance. |
| Owner lifecycle | An owner has acknowledged a rent and another start was rejected | The owner returns one rental, leaves another active, and shuts down cleanly | The owner can acknowledge both mutations. The next instance starts and returns exactly the remaining rental, with the same ID and movie ID in the JSON file. |
| Independent files | Two instances target different rental files | Both start and rent a movie | Both succeed and each file contains only its own rentals. |
| Failed initialization | Startup has acquired ownership and encounters invalid rental JSON | Startup rejects and the file is subsequently repaired | The failed start leaves the invalid data intact, and a fresh instance can open the repaired file. |

</intent-contract>
</frozen-after-approval>

## Code Map

- `apps/api/store.js` — `openStore` loads state before creating its private write queue. Acquire ownership before `loadRentals`. Reuse `saveRentals` and its write, sync, and rename sequence.
- `apps/api/server.js` — `createServer` owns the store lifecycle. The direct entry point calls `listen` separately and is responsible for closing the app on listen failure and graceful process shutdown.
- `apps/api/rentals.test.js` — The fixture already uses temporary files, ephemeral ports, HTTP requests, and restart via `app.close()`. Reuse those seams while keeping competing apps independently managed.
- `README.md` — The local run instructions are the operator-facing place to document ownership errors and recovery.

## Tasks & Acceptance

1. [ ] `apps/api/rentals.test.js` — After recorded approval, add a focused FR-03 regression first. Start an owner with a synthetic catalog and temporary store, rent a title over HTTP, then start an independent Node process against the same file on an ephemeral port. Assert that the contender rejects with the ownership error before serving. Register teardown before making assertions and confirm the baseline fails because the contender can start.
2. [ ] `apps/api/store.js` and `apps/api/server.js` — Add exclusive acquisition before loading the snapshot. Release on load or app initialization failure and from an awaited Fastify `onClose` hook after requests and queued writes drain. Close the app after a failed CLI bind and route normal CLI shutdown signals through `app.close()`. Rerun the first regression to green.
3. [ ] `apps/api/rentals.test.js` — Add focused startup and HTTP scenarios for simultaneous claims, owner rent and return after rejection, clean reopen with the exact remaining rental, independent files, and retry after invalid JSON. Compare saved JSON before and after the rejected start and after successful mutations. When adding behavior beyond the first slice, capture a failing check before changing production code.
4. [ ] `README.md` — Document the startup message, clean shutdown, and recovery after abrupt termination. Tell the operator to remove the empty ownership directory only after confirming that every API instance using that store has stopped.

**Acceptance Criteria:**

- Given an owner serving a temporary store, when a second process attempts startup against that store, then the contender exits unsuccessfully with actionable guidance, exposes no listening endpoint for rent or return, and leaves the saved bytes intact.
- Given successful owner rent and return responses after a competing start is rejected, when the owner closes and a replacement opens the same store, then `GET /api/state` and the saved JSON agree on the exact active rental set.
- Given two different state files, when both apps run and accept rental requests, then each file contains its own acknowledged records and both use the existing JSON array format.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Design Notes

The full route is automatic. Ownership lifecycle handling and the process-level regressions are expected to exceed 100 changed lines.

Use an atomically created sibling directory such as `rentals.json.lock`. Create the parent if needed and resolve the store path consistently for both locking and I/O, including equivalent relative and absolute paths and symlink aliases to an existing target. Fail closed on a dangling state-file symlink. Translate an existing ownership directory into the actionable startup error and preserve other filesystem errors. Release only a claim acquired by this instance, once, with nonrecursive removal. On a forced exit the marker may remain, so startup continues to fail closed pending operator recovery. Keep the filesystem claim in the store and lifecycle wiring in the server.

## Verification

- `node --test --test-name-pattern=FR-03 apps/api/rentals.test.js` — Capture the first regression failing at startup ownership on the baseline and passing after the fix. Record each scenario and its outcome.
- `npm test` — Verify the startup and HTTP cases above, plus existing persistence, failed saves, and legacy return coverage. The child-process seam proves independent-process exclusion. HTTP and disk assertions establish what was acknowledged and persisted.
- `npm run lint`, `npm run typecheck`, and `npm run build` — Verify repository checks. After Chromium setup, run `npm run test:e2e` for existing rental lifecycle coverage.
- Record commands, results, and uncovered behavior in the handover. Link the accepted ticket, Issue #10, and implementation PR through the scheduler's delivery flow after code review and required checks.

## Auto Run Result

Status: ready-for-dev. The read-only preflight confirmed a clean detached checkout at `main` and `origin/main`, the accepted ticket on `main`, and both links to and from open Issue #10. The scheduler will write this plan. Application changes, tests, and code review are pending.

Before implementation, a human reviewer with repository write access who is distinct from the PR author must approve the full plan commit on Issue #10. Record that comment in the plan outside the frozen block and keep the approved revision in implementation branch history.
