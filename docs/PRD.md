---
title: Movie Rental MVP
template: prd-epic
status: final
updated: '2026-12-01'
---

# Movie Rental MVP

## Table of Contents

- [Context](#context)
- [Journeys and flows](#journeys-and-flows)
- [Requirements](#requirements)
- [Rules, edge cases and failure modes](#rules-edge-cases-and-failure-modes)
- [Instrumentation](#instrumentation)
- [Product specifics](#product-specifics)
- [Chunky story slice map](#chunky-story-slice-map)
- [Open questions](#open-questions)

## Context

Build a small English-only web app for renting movies. The MVP serves one demo renter using a small, preloaded catalog. The renter can find an available movie, rent it, and return it from their active rentals.

The demo covers rental tracking. Payments, streaming, accounts, and catalog administration are outside the MVP.

## Journeys and flows

**UJ-1. Pick up and return a movie.** The renter opens the catalog and checks availability (FR-1). They rent an available movie and see it in Active Rentals (FR-2, FR-3). They return it and see it available again in the catalog (FR-4).

## Requirements

- **FR-1.** The renter can browse the catalog and see each movie's title and whether it is available.
- **FR-2.** The renter can rent an available movie. On success, the catalog marks it as rented.
- **FR-3.** The renter can see the movies they currently have rented, including after reloading the page.
- **FR-4.** The renter can return an active rental. On success, it leaves Active Rentals and the movie becomes available again.

## Rules, edge cases and failure modes

- Each movie can have one active rental. If two requests try to rent it at once, only one can succeed.
- Returning an already returned rental leaves the existing state intact.
- When a save fails, show an English error and refresh the displayed state from the server before retrying. Confirm success only after the server saves the change.
- Give the catalog and active rentals a clear empty state. Use explicit, text-based availability labels.

## Instrumentation

Verify browse → rent → reload → return → rent again in a browser with seeded data. At the API boundary, verify duplicate rent and return behavior, failed saves, and persistence across a server restart.

## Product specifics

Use the [project UX theme](UX_THEME_FOUNDATION.md) for typography, color, and component patterns. The UI and project documentation use English.

## Chunky story slice map

Deliver UJ-1 as one end-to-end slice covering FR-1 through FR-4. Record browser and API evidence in the implementation plan once the ticket is approved.

## Open questions

- **OQ-2.** Decide where to host the demo if remote access is needed (project owner, before deployment).
