# [Bug] Prevent overlapping API starts from overwriting rental state

**Labels:** bug

**GitHub Issue:** [#10](https://github.com/Capco-Thailand/pod4-test-2/issues/10)

**Feature ID:** FR-03

**Product context:** [Movie Rental MVP](../PRD.md)

**State:** Accepted on main. Awaiting human plan approval.

## Bug summary

Two local API instances can open the same rental file and both accept writes from independent in-memory snapshots. The later write can erase a successful earlier rental. This violates the [single-writer decision](../adr/0001-movie-rental-stack.md) and the [PRD](../PRD.md) requirement to retain active rentals.

## Severity

High — The API can acknowledge a rent as successful and subsequently lose its stored record. An overlapping local start can affect the entire rental file.

## Steps to reproduce

1. Use a synthetic catalog with `demo-one` and `demo-two` and a shared temporary rental file with no existing rentals.
2. Open two Fastify server instances against that same path before the first write.
3. Rent `demo-one` through the first instance, then rent `demo-two` through the second instance. Inspect the saved file.

## Expected vs. actual behavior

Expected: An instance cannot accept rental writes while another live API instance owns the same store. A save acknowledged by the owner remains stored.

Actual: Both rent requests return HTTP 201. The saved file contains only `demo-two` after the second request.

## Environment

Local Fastify API at `d99f311`, Node.js 26.7.0, Windows, synthetic catalog and a shared temporary state file.

## Evidence and logs

The reproduction returned `201` from each server instance and `["demo-two"]` from the persisted file. Each call to [openStore](../../apps/api/store.js) loads its own state and owns a separate write queue.

## Related Issues or PRs

[FR-01 issue #5](https://github.com/Capco-Thailand/pod4-test-2/issues/5) and [implementation PR #7](https://github.com/Capco-Thailand/pod4-test-2/pull/7).

## Verification criteria

- [ ] While one API instance owns a rental file, a second instance using that path fails to start with an actionable error and cannot acknowledge any rent or return.
- [ ] The active owner can still rent and return normally. Its acknowledged writes remain intact after the rejected start and after restart.
- [ ] A new instance can acquire the same store after the owner shuts down cleanly. Separate state files can be opened independently.
- [ ] Add an API or startup regression using two independent instances and a temporary state file. Preserve the single API process deployment model and existing JSON format.

## Definition of Done

- [ ] A human approves the implementation plan before implementation.
- [ ] Acceptance criteria and applicable tests pass.
- [ ] Evidence and implementation scope are recorded in the handover.
- [ ] Code review and required checks pass.
- [ ] The issue, accepted ticket, and implementation PR are linked.
