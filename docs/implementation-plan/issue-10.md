---
title: 'FR-03 Prevent overlapping API starts from overwriting rental state'
type: bugfix
ticket: ''
created: '2026-12-02'
status: built
baseline_revision: '612aa23a8052b67008cea9d6a38c7757e9ddfcfc'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: true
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

1. [x] `apps/api/rentals.test.js` — After recorded approval, add a focused FR-03 regression first. Start an owner with a synthetic catalog and temporary store, rent a title over HTTP, then start an independent Node process against the same file on an ephemeral port. Assert that the contender rejects with the ownership error before serving. Register teardown before making assertions and confirm the baseline fails because the contender can start.
2. [x] `apps/api/store.js` and `apps/api/server.js` — Add exclusive acquisition before loading the snapshot. Release on load or app initialization failure and from an awaited Fastify `onClose` hook after requests and queued writes drain. Close the app after a failed CLI bind and route normal CLI shutdown signals through `app.close()`. Rerun the first regression to green.
3. [x] `apps/api/rentals.test.js` — Add focused startup and HTTP scenarios for simultaneous claims, owner rent and return after rejection, clean reopen with the exact remaining rental, independent files, and retry after invalid JSON. Compare saved JSON before and after the rejected start and after successful mutations. When adding behavior beyond the first slice, capture a failing check before changing production code.
4. [x] `README.md` — Document the startup message, clean shutdown, and recovery after abrupt termination. Tell the operator to remove the ownership directory only after confirming that every API instance using that store has stopped.

**Acceptance Criteria:**

- Given an owner serving a temporary store, when a second process attempts startup against that store, then the contender exits unsuccessfully with actionable guidance, exposes no listening endpoint for rent or return, and leaves the saved bytes intact.
- Given successful owner rent and return responses after a competing start is rejected, when the owner closes and a replacement opens the same store, then `GET /api/state` and the saved JSON agree on the exact active rental set.
- Given two different state files, when both apps run and accept rental requests, then each file contains its own acknowledged records and both use the existing JSON array format.

## Implementation Notes

- `apps/api/store.js` canonicalizes the state path, claims an atomic sibling directory before reading, preserves the existing JSON and save queue, and releases once after queued writes settle. Temporary saves use the ownership directory so they cannot replace a sibling store's data.
- `apps/api/server.js` awaits store close from Fastify and releases after initialization or CLI bind failures. CLI shutdown signals use the same close path.
- `apps/api/rentals.test.js` proves exclusion in another Node process; the owner remains writable and its exact remaining rental survives reopen. The implementer observed the baseline contender listen successfully (exit 0 instead of 1); the same focused check passed after the fix.
- `README.md` documents normal shutdown and stale-marker recovery.

### Verification evidence

- [Command output](../../test-results/issue-10-verification.txt), [Chromium HTML report](../../playwright-report/index.html), and [API scenarios](../../apps/api/rentals.test.js) are available in this checkout.
- Competing starts: the focused suite passed both cross-process overlap (exit 1 before listening, actionable path-specific message, unchanged bytes) and simultaneous claim (one winner).
- Owner lifecycle: the HTTP and disk assertions passed for rent and return after the rejection and for the exact remaining record after reopen.
- Independent files: both HTTP rents succeeded, with each file containing its own acknowledged rental only. An added sibling-name regression reproduced data loss with the old save temporary and passed after moving that temporary into the ownership directory.
- Failed initialization: invalid bytes survived rejection; a fresh server opened the repaired file and returned the expected rental.
- Final `node --test --test-name-pattern=FR-03 apps/api/rentals.test.js`: 5 passed. `npm test`: 12 passed. `npm run lint`, `npm run typecheck`, `npm run build`, and `git diff --check`: passed. `npm run test:e2e`: 10 passed on Chromium.
- Supplemental checks: bind failure releases ownership; simulated shutdown signals follow the close path; a Windows directory junction aliases the same claim; the disappearing-marker race produces the ownership error; a dangling Windows junction used as the state path rejects with `ENOENT` before claiming and remains unchanged.

## Plan Change Log

- Approved-plan mode: routed directly from `ready-for-dev` to implementation. The scheduler verified human approval; preflight confirmed the baseline matches `HEAD`, `main`, and `origin/main`, the ticket is on `main`, and Issue #10 links back to it. The ticket link and frozen intent are unchanged.

## Review Triage Log

### 2026-12-02 — Review pass
- verdicts: 5 findings — high 1, medium 2, low 2, false 0, maybe-false 0
- findings:
  - `[high]` `[patch]` Fixed save-temporary name collided with an independently opened sibling store — reproduced data loss, moved temporary saves inside the acquired ownership directory, and verified both stored records survive.
  - `[medium]` `[patch]` Lexically collapsing symlink-plus-dot-dot can redirect existing state on POSIX — resolve the supplied parent through the filesystem first; Windows alias checks passed, but POSIX runtime coverage is unavailable here.
  - `[medium]` `[patch]` A lock removed between failed acquisition and inspection returned raw `EEXIST` — the vanished marker now yields the actionable ownership error; the implementer's focused race check passed.
  - `[low]` `[patch]` Aliased Windows `TEMP` paths could cause false failures — ownership assertions now compare filesystem-canonical paths.
  - `[low]` `[reject]` Evidence was not linked in the interim plan — a plan-only finding is not a product patch. Final handover links the command output, API scenarios, and Chromium report.

## Design Notes

The full route is automatic. Ownership lifecycle handling and the process-level regressions are expected to exceed 100 changed lines.

Use an atomically created sibling directory such as `rentals.json.lock`. Create the parent if needed and resolve the store path consistently for both locking and I/O, including equivalent relative and absolute paths and symlink aliases to an existing target. Fail closed on a dangling state-file symlink. Translate an existing ownership directory into the actionable startup error and preserve other filesystem errors. Release only a claim acquired by this instance, once, with nonrecursive removal. On a forced exit the marker may remain, so startup continues to fail closed pending operator recovery. Keep the filesystem claim in the store and lifecycle wiring in the server.

## Verification

- `node --test --test-name-pattern=FR-03 apps/api/rentals.test.js` — Capture the first regression failing at startup ownership on the baseline and passing after the fix. Record each scenario and its outcome.
- `npm test` — Verify the startup and HTTP cases above, plus existing persistence, failed saves, and legacy return coverage. The child-process seam proves independent-process exclusion. HTTP and disk assertions establish what was acknowledged and persisted.
- `npm run lint`, `npm run typecheck`, and `npm run build` — Verify repository checks. After Chromium setup, run `npm run test:e2e` for existing rental lifecycle coverage.
- Record commands, results, and uncovered behavior in the handover. Link the accepted ticket, Issue #10, and implementation PR through the scheduler's delivery flow after code review and required checks.

## Auto Run Result

Status: built. A rental file has one live API owner. A competing process exits before serving; clean close releases ownership after pending writes. The existing rental JSON, HTTP behavior, and single-process deployment model are unchanged.

- Files: `apps/api/store.js` handles ownership and saves; `apps/api/server.js` handles lifecycle; `apps/api/rentals.test.js` adds regressions; `tests/movie-rental.spec.js` and `docs/TESTING_STANDARD.md` update failed-save fixtures; `README.md` documents operator recovery; this plan records the handover.
- Verification: every frozen matrix row passed. See [verification evidence](#verification-evidence) for red-to-green results and successful required checks after review patches.
- Quick review: four patches (1 high, 2 medium, 1 low), no deferred items, and one rejected plan-only finding. See [review triage](#review-triage-log).
- Follow-up recommended: verify direct file symlinks on a Windows host with symlink privileges and symlink-plus-dot-dot paths on POSIX. This host passed Windows junction checks but could not create file symlinks and has no POSIX runtime. Abrupt termination can leave a claim that requires operator recovery.
- The accepted ticket and approval evidence are unchanged. Changes remain unstaged and uncommitted; PR linkage and publishing are left to the scheduler.

**Plan approval:** https://github.com/Capco-Thailand/pod4-test-2/issues/10#issuecomment-7338012052
**Plan approval event:** 37927893098
