# [Bug] Allow returns for restored rentals with legacy IDs

**Labels:** bug

**GitHub Issue:** [#9](https://github.com/Capco-Thailand/pod4-test-2/issues/9)

**Feature ID:** FR-02

**Product context:** [Movie Rental MVP](../PRD.md)

**State:** Accepted on main. Implementation pending.

## Bug summary

The API lists a restored rental as active when its ID is a legacy slug, but its return endpoint rejects that same ID. This leaves one title rented with no return path. See [FR-01](fr-01-rent-and-return-movies.md) and the return requirement in the [PRD](../PRD.md).

## Severity

Medium — The affected rental cannot be returned. Rentals with standard IDs and unrelated titles remain usable.

## Steps to reproduce

1. Start the API with a synthetic catalog containing `demo-one` and a temporary rental file containing `[{"id":"legacy-rental","movieId":"demo-one"}]`.
2. Call `GET /api/state` and confirm that `legacy-rental` appears as active.
3. Call `DELETE /api/rentals/legacy-rental` and read the state again.

## Expected vs. actual behavior

Expected: A safe legacy ID returned in the active snapshot can be used to return that rental. The next snapshot shows the title available.

Actual: The API returns HTTP 400. The rental remains active in the next snapshot.

## Environment

Local Fastify API at `d99f311`, Node.js 26.7.0, Windows, synthetic catalog and temporary state file.

## Evidence and logs

Fastify HTTP injection reproduced an active ID of `legacy-rental`, a return status of `400`, and one rental remaining. The file loader accepts string IDs in [store.js](../../apps/api/store.js). The return route currently accepts UUIDs only in [server.js](../../apps/api/server.js).

## Related Issues or PRs

[FR-01 issue #5](https://github.com/Capco-Thailand/pod4-test-2/issues/5) and [implementation PR #7](https://github.com/Capco-Thailand/pod4-test-2/pull/7).

## Verification criteria

- [ ] A restored rental with a legacy ID made of 1 to 100 ASCII letters, digits, or hyphens can be returned by exact ID. A successful return updates the snapshot and persists across API restart.
- [ ] A malformed or unmatched non-UUID ID is rejected without changing any rental. Repeating a legacy return cannot remove a newer rental for the same title.
- [ ] Standard UUID rent and return flows, including repeated returns, retain their existing behavior.
- [ ] Add an API regression in the existing `npm test` suite using a temporary file. Keep the work limited to the API and the persisted record contract.

## Definition of Done

- [ ] Acceptance criteria and applicable tests pass.
- [ ] Evidence and implementation scope are recorded in the handover.
- [ ] Code review and required checks pass.
- [ ] The issue, accepted ticket, and implementation PR are linked.
