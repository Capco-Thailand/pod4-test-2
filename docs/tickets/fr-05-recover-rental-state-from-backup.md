# [Story] Recover demo rental state from a backup

**Labels:** story

**GitHub Issue:** [#18](https://github.com/Capco-Thailand/pod4-test-2/issues/18)

**Feature ID:** FR-05

**Product context:** [Movie Rental MVP](../PRD.md)

**Priority:** High

**Risk:** High - An incorrect restore can overwrite all saved rentals for the demo.

**State:** Accepted on main.

## Summary and objective

Let a demo operator recover the local rental store from a known-good copy after accidental data loss or corruption.

## User story or requirement

As a demo operator, I want to validate and restore a backup so I can recover the open rentals saved in that backup.

## Business or technical context

The [PRD](../PRD.md#requirements) requires active rentals to persist. The [stack decision](../adr/0001-movie-rental-stack.md) sets a single API writer and JSON persistence. A restore runs locally with explicit operator confirmation while the API is stopped.

## Acceptance criteria

- [ ] With the API stopped and a valid backup selected, a confirmed restore makes the backed-up open rentals and corresponding catalog availability visible after restart.
- [ ] A missing or invalid backup, a running API, or a cancelled confirmation prevents replacement and leaves the current rental file intact.
- [ ] Before replacing an existing rental file, the procedure saves a separate recovery copy and tells the operator how to recover from an interrupted restore.

## Scope and out of scope

The deliverable covers local recovery from an existing JSON backup. Scheduled backups, remote storage, and multi-instance recovery are outside scope.

## Dependencies

The [FR-01 rental flow](./fr-01-rent-and-return-movies.md) and the store ownership behavior described in [FR-03](./fr-03-prevent-rental-state-overwrite.md).

## Related subtasks

None.

## Accepted decisions and readiness

Ready for requirements review. Human approval of the implementation plan is required before implementation. As an additional verification step, have a second operator follow the recovery instructions against disposable state.

## UX handoff references

N/A. Recovery is a local operator procedure.

## Definition of Done

- [ ] Human plan approval recorded
- [ ] Acceptance criteria satisfied and applicable tests completed
- [ ] Recovery instructions and verification evidence recorded
- [ ] Required review and checks passed
- [ ] Related Issue, PR, and handover linked
