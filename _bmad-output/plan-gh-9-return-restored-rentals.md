---
title: 'Allow returns for restored rentals with legacy IDs'
type: bugfix
ticket: ''
created: '2026-12-02'
status: built
baseline_revision: '774ec82037123a653690f38393f40f388acdc778'
route: oneshot
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** The API exposes restored rentals in its active snapshot, but the UUID-only return route rejects safe legacy IDs and leaves those titles rented.

**Approach:** Accept 1 to 100 ASCII letters, digits, or hyphens as legacy IDs. Match IDs exactly against active persisted records inside the serialized update. Reject malformed and unmatched legacy IDs with HTTP 400 and preserve successful no-op UUID retries. Use the existing atomic save before confirming a successful return. Keep scope on the API and persisted record contract.

</intent-contract>

## Implementation Notes

Oneshot selected because the change fits within 100 lines across the API route, store decision type, and existing HTTP test file. Medium follows the accepted bug severity.

Preflight confirmed the accepted ticket at main and the reciprocal issue link. The local implementation branch started clean. No human plan approval applies to Medium severity.

- The return schema accepts a legacy ASCII ID or the existing Fastify UUID format. The route uses the same UUID validator to preserve no-op retries, including UUID forms already accepted by Fastify.
- The serialized store callback reuses exact matching in returnMovie. A legacy ID with zero or multiple matches yields HTTP 400 without a file write. The store decision type now includes 400.
- The temporary-file HTTP regression failed before the production change because DELETE returned 400 for an active mixed-case legacy ID. Fastify also rejected the 101-character path with 414 before route validation. The rejection check preserves that existing router behavior and verifies that persisted state is unchanged.

## Plan Change Log

## Review Triage Log

### 2026-12-02 — Review pass

- verdicts: 2 findings — high 0, medium 1, low 1, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` One legacy DELETE could remove two restored records sharing an ID. The regression reproduced HTTP 200. Requiring one match now yields HTTP 400 and preserves both records and the saved file.
  - `[low]` `[patch]` The ignored live report was the only browser evidence location. Archived and verified the complete final report and attachments under local test results.

## Verification

- Legacy return and persistence. Given a temporary file with active legacy rentals, when DELETE uses exact IDs including the accepted length boundaries, then it returns HTTP 200, GET omits the returned records, the title can be rented again, and the removal survives restart.
- Rejection and retries. Given active rentals, when DELETE uses malformed, unmatched, or case-mismatched legacy IDs, including a stale legacy ID after rerenting the title, then it is rejected and the active snapshot and saved file stay unchanged. Route validation and unmatched legacy IDs return 400. Fastify can reject oversized path segments with 414 before route validation.
- UUID compatibility. Given a standard UUID rental, when it is returned and that return is repeated after rerental, then the current HTTP 200 behavior and the newer rental are preserved.
- Write a regression in apps/api/rentals.test.js before the production edit and record the red and green results. The selected seam is the existing HTTP fixture with a temporary JSON file. It proves client-visible API outcomes and restart persistence.
- Run npm test, npm run build, npm run lint, npm run typecheck, and the existing browser suite for rental lifecycle compatibility.

### Observed results

- Legacy return and persistence passed in the FR-02 exact-ID HTTP regression. The original route returned 400 for the active ID. After the fix, DELETE returned 200 for the mixed-case ID and the 1- and 100-character boundaries, and reopening the same file preserved the removals.
- Rejection and retries passed in both FR-02 HTTP regressions. Case mismatch, unknown IDs, ambiguous duplicate IDs, disallowed characters, and stale legacy retries failed with 400. The 101-character path failed with 414. The snapshot and saved file were unchanged after rejection, including after rerenting the title.
- UUID compatibility passed in the existing FR-01 AC-3 and AC-4 HTTP scenario. Return and repeated return were 200. The newer rental survived both the repeat and restart.
- npm test passed 7 of 7. npm run build, npm run lint, and npm run typecheck passed.
- npm run test:e2e passed all 10 existing Chromium scenarios in 16.8 seconds on the final tree. [Playwright report archive](../test-results/fr-02-playwright-report.zip)

## Auto Run Result

Status: built

The API now returns a uniquely matched restored legacy rental, saves the removal, and exposes the updated snapshot. Rejected and stale legacy IDs preserve the saved file, and UUID repeats retain their existing HTTP 200 behavior.

- [API route](../apps/api/server.js) validates legacy IDs and requires one match in the serialized update.
- [Store](../apps/api/store.js) allows the rejected return decision without changing the JSON record shape.
- [HTTP regression tests](../apps/api/rentals.test.js) cover legacy boundaries, restart, rejection, and retry behavior.
- [Project handover](../docs/implementation-plan/fr-02-return-restored-rentals.md) links the accepted ticket and [issue #9](https://github.com/Capco-Thailand/pod4-test-2/issues/9).

Quick review produced two patches, one medium and one low. Zero high, deferred, or rejected findings. Follow-up review recommendation is false.

Final verification passed on Node.js 26.7.0. `npm test` passed 7 tests, `npm run test:e2e` passed 10 Chromium tests in 16.8 seconds, and `npm run build`, `npm run lint`, `npm run typecheck`, and `git diff --check` passed. The complete [local browser evidence archive](../test-results/fr-02-playwright-report.zip) includes the report and attachments.

No residual implementation risk was identified in the accepted scope. The verified files remain unstaged and uncommitted. The scheduler owns the implementation PR link and GitHub checks.
