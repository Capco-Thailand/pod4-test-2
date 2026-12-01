# [Story] Browse, rent, and return movies

**Labels:** story

**GitHub Issue:** Pending ticket/UX PR merge

**Feature ID:** FR-01

**Product context:** [Movie Rental MVP](../PRD.md)

**Risk:** Medium — Renting and returning change persisted state, and concurrent requests must preserve availability.

**State:** Accepted locally. Ticket/UX PR pending.

## Summary and objective

Deliver the first complete rental journey for one demo renter with a preloaded catalog.

## User story or requirement

As a demo renter, I want to check movie availability, rent a movie, and return it so I can manage my active rentals.

## Business or technical context

The [PRD](../PRD.md) supplies journey UJ-1 and requirements FR-1 through FR-4. The [stack decision](../adr/0001-movie-rental-stack.md) gives Fastify ownership of JSON persistence. Run the demo locally with synthetic catalog data and one API process. The public deployment and account model are outside this ticket.

## Acceptance criteria

- [ ] **AC-1.** A renter can open a seeded catalog and read each movie's title and Available or Rented status. The catalog shows a clear loading, empty, or read-error state when applicable.
- [ ] **AC-2.** Renting an available movie marks it Rented and adds it once to Active Rentals. Concurrent rent requests for the same movie leave exactly one active rental.
- [ ] **AC-3.** Active Rentals shows open rentals after a page reload and an API restart. An empty list explains how to find a movie.
- [ ] **AC-4.** Returning an active rental removes it from Active Rentals and makes the movie available again. A repeat return for that rental leaves the state intact.
- [ ] **AC-5.** A failed save preserves the last persisted state. The UI reports the failure in English and re-reads the server state before another attempt. It confirms success only after the save succeeds.
- [ ] **AC-6.** Both views work at 320 px and desktop widths. A renter can switch views and complete the rental flow by keyboard, with visible focus and text-based feedback.

## Scope and out of scope

Includes a read-only catalog, rent and return actions, and one active rental per title. Accounts, payments, streaming, due dates, and catalog administration are outside scope.

## Dependencies

GitHub ticket policy verification is required before opening the ticket/UX PR. Implementation also requires the merged ticket and linked Issue on main.

## Related subtasks

None.

## Accepted decisions and readiness

React, Fastify, JSON file storage, English-only copy, and the [project theme](../UX_THEME_FOUNDATION.md) were selected at kickoff. On 2026-12-01, the project owner accepted the single demo renter, seeded catalog, and linked Catalog and Active Rentals layouts for the first Movie Rental ticket.

## UX handoff references

- [Visual design](../../design/DESIGN.md)
- [Experience and mockup verification](../../design/EXPERIENCE.md)
- [Browser preview](../../design/page/index.html)

## Definition of Done

- [ ] Acceptance criteria satisfied
- [ ] Applicable tests completed
- [ ] Relevant documentation updated
- [ ] Code review completed, if applicable
- [ ] CI checks passed, if applicable
- [ ] Related Issues and PRs linked
- [ ] Progress and handover updated
- [ ] No unresolved blockers
