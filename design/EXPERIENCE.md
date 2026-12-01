---
title: Movie Rental experience
status: final
updated: '2026-12-01'
---

# Movie Rental experience

## Foundation

The [accepted ticket](../docs/tickets/fr-01-rent-and-return-movies.md) defines the behavior for a single demo renter. [DESIGN.md](DESIGN.md) and the [project theme](../docs/UX_THEME_FOUNDATION.md) define its visual design.

## Information Architecture

Catalog and Active Rentals are the two views. Catalog opens by default and shows availability for each title. Active Rentals lists only open rentals.

## Voice and Tone

Keep labels and confirmation in English. Name the result in messages such as “Harbor Lights rented.” For a failure, say what happened and give the user an action.

## Component Patterns

Use native navigation links with a current-view indication. Put each Rent or Return button in its movie row and give it an accessible name that includes the movie title.

## State Patterns

| State | Feedback |
| --- | --- |
| Loading | Say which list is loading. |
| Empty catalog | Show “No movies in the catalog.” |
| Empty rentals | Show “You have no active rentals” with a link to Catalog. |
| Read failure | Show an inline error and a Retry button. |
| Pending action | Show progress at the acted-on button and guard repeat activation. |
| Saved action | Announce the movie and completed action. Refresh both views from the confirmed state. |
| Failed save | Show the error and refresh the state from the server before enabling a new attempt. |

## Interaction Primitives

A single button activates rent or return. Preserve focus during pending and failed actions. After success, focus the view heading when the acted-on button is removed.

## Accessibility Floor

Use semantic headings, visible keyboard focus, and 44 px control targets. A polite live region announces a saved action and an alert announces errors. Labels carry availability independently of color. Keep each view readable without horizontal scrolling at 320 px.

## Key Flows

The renter opens Catalog, rents Harbor Lights, switches to Active Rentals, returns Harbor Lights, and checks that the title is available again.

## Approval

The project owner confirmed the combined screen layout and single-renter demo on 2026-12-01.

## Mockup Verification

[Open the preview index](page/index.html) for the interactive flow and the loading, empty, read-error, and save-error previews. The prototype uses sample movies and tab-local state. API restart persistence, concurrent operations, and storage failures belong to implementation verification.

Edge and Playwright checks passed at 1280 px and 320 px on 2026-12-01. Both widths covered browse, rent, reload, return, empty views, loading, recovery from read and save errors, and 44 px controls without horizontal overflow. Keyboard activation showed visible focus and retained focus through the failed save.

UI UX Pro Max checks informed the sequential heading levels, native keyboard navigation, and a single contextual status announcement.
