# Project coding standard

## Stack and tooling

Use React for the frontend, Fastify on Node.js for the API, and JSON for persistence. Follow the [stack decision](adr/0001-movie-rental-stack.md) and the [shared engineering guardrails](../foundation/docs/ENGINEERING_GUARDRAILS.md).

## Project layout

Put React in `apps/web/` and Fastify in `apps/api/`. Keep seeded catalog fixtures separate from the runtime JSON store. Keep the runtime file outside the browser's public assets and out of Git.

## Code conventions and boundaries

- Use English for UI copy, documentation, and BMad artifacts.
- Use the [project theme](UX_THEME_FOUNDATION.md) for UI tokens and component styling.
- Validate rental requests at the Fastify boundary. Keep rental rules independent of HTTP routing and file access.
- Read and write persistent data through the server's storage module. Apply the concurrency and write rules in the stack decision.

## Verification

Follow the [project testing guide](TESTING_STANDARD.md). Define the exact build, test, and browser commands in the same change that scaffolds the apps. Verify the rental lifecycle in the browser and persistence and conflicting actions at the API boundary.
