# [Story] Verify the demo rental flow before a walkthrough

**Labels:** story

**GitHub Issue:** [#17](https://github.com/Capco-Thailand/pod4-test-2/issues/17)

**Feature ID:** FR-04

**Product context:** [Movie Rental MVP](../PRD.md)

**Priority:** Medium

**Risk:** Medium - A false pass can hide a broken rental flow until the demo.

**State:** Accepted on main.

## Summary and objective

Give the demo operator a repeatable way to verify the rental journey on a fresh local instance.

## User story or requirement

As a demo operator, I want a short smoke-check guide so I can confirm the rental flow before a walkthrough.

## Business or technical context

The [PRD](../PRD.md#instrumentation) calls for a browser check using seeded data. Reuse the local setup in the [README](../../README.md) and the evidence guidance in the [testing guide](../TESTING_STANDARD.md).

## Acceptance criteria

- [ ] The guide starts from a seeded catalog and an isolated temporary rental file. It explains how to confirm the demo is using that file before performing a rental.
- [ ] The guide lists the expected screen state after browse, rent, reload, return, and rent again.
- [ ] When any step fails, the guide explains how to record the failing step and observed result. The operator can clean up the temporary state after a pass or failure.

## Scope and out of scope

The deliverable is a manual local verification guide. Browser automation and application changes are outside scope.

## Dependencies

The [FR-01 rental flow](./fr-01-rent-and-return-movies.md).

## Related subtasks

None.

## Accepted decisions and readiness

The draft assumes a local demo using synthetic data. Ready for requirements review.

## UX handoff references

N/A. The guide uses the existing rental screens.

## Definition of Done

- [ ] Acceptance criteria satisfied
- [ ] A smoke run from a fresh temporary file recorded
- [ ] Relevant documentation updated
- [ ] Required review and checks passed
- [ ] Related Issue, PR, and handover linked
