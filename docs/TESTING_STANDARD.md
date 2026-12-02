# Project testing guide

Follow the [shared testing standard](../foundation/docs/TESTING_STANDARD.md) for test-first work, acceptance criteria coverage, and evidence.

| Setting | Project value |
| --- | --- |
| API | `npm test` runs Node's test runner against Fastify over HTTP. |
| Browser E2E | Install Chromium with `npx playwright install chromium`, then run `npm run test:e2e`. Playwright starts Vite on port 45173 and the browser tests start Fastify on port 43001. |
| Production and source checks | Run `npm run build`, `npm run lint`, and `npm run typecheck`. |
| Fixtures | Tests use the synthetic catalog and a temporary rental file per test. Creating a directory at `rentals.json.lock/rentals.tmp` makes opening the temporary file for writing fail. The tests remove the blocker before closing the API so it can release ownership. Playwright controls HTTP response timing and can reject the recovery read. |
| Evidence | Open `playwright-report/index.html` for the HTML report and screenshot attachments. Keep the complete report directory together. |

## FR-01 acceptance coverage

| Criterion | Verification | Expected observation |
| --- | --- | --- |
| AC-1 | API seeded and empty reads. Browser lifecycle and delayed read scenarios. | Titles and text availability are visible. Loading names the current view, read failure offers Retry, and an empty catalog explains the state. |
| AC-2 | API concurrent requests. Browser keyboard lifecycle and concurrent rent. | Concurrent rents return one 201 and one 409. Catalog marks the title Rented, reports the conflict, and Active rentals shows it once. |
| AC-3 | API closes and reopens with the saved file. Browser reload and empty rentals. | The saved rental remains visible. The empty list offers a link back to Catalog. |
| AC-4 | API repeated return after renting the same title again. Browser keyboard lifecycle and stale return. | A return removes the open rental and restores availability. Returning the old ID reports that the newer rental remains open. |
| AC-5 | API failure opening the sibling temporary file for rent and return. Browser failed save, rejected recovery read, and explicit Retry. | The API returns 503 and keeps the previous persisted state. The failed control retains focus and stays unavailable through the rejected read. Retry must load the current state before another mutation can confirm success. |
| AC-6 | Browser keyboard and mockup comparisons at 1280 px and 320 px. | Both views support visible keyboard focus, 44 px controls, and the complete rent-and-return flow without horizontal scrolling. Stable Catalog and Active rentals match the approved mockup. |

The development server test verifies that Vite returns 403 for a direct filesystem request for an API fixture.

### Verification record

Verified on 2026-12-02 at 11:17 ICT with Node.js 26.7.0 and Chromium 159.0.8154.6. The worktree contained the FR-01 implementation on baseline `c1931848835f5bbf4dbf65e84abe477de612eeef`.

- `npm test` passed all five HTTP scenarios. Before the API implementation, the same command reached the HTTP server and received 404 for the missing routes.
- `npm run test:e2e` passed all ten Chromium scenarios in 16.3 seconds. Before the React implementation, the 320 px keyboard lifecycle failed at the first heading assertion. The visual comparisons allow one level of antialiasing rounding per color channel. [Playwright HTML report](../playwright-report/index.html)
- `npm run build`, `npm run lint`, and `npm run typecheck` passed. AC-1 through AC-6 have passing coverage in the suite above.

- AC-3 also passed in Chromium after terminating the original API process, starting a second process against the same temporary state file, and reloading Active rentals. The same rental appeared once.
- AC-5 also passed when a Windows read-sharing file lock blocked atomic replacement of the saved state. The API returned 503, removed the temporary file, and returned the same last saved state after reopening. A later mutation succeeded after unlocking the file.
