# Movie Rental

A local movie rental app for one demo renter. Browse the catalog, rent available titles, and return them from Active rentals. See the [MVP requirements](docs/PRD.md), [stack decision](docs/adr/0001-movie-rental-stack.md), and [UX theme](docs/UX_THEME_FOUNDATION.md).

## Run locally

Install dependencies with Node.js 22.12 or newer.

```sh
npm ci
```

Start one API process and the web app in separate terminals.

```sh
npm run dev:api
```

```sh
npm run dev:web
```

Open [Movie Rental on port 5173](http://127.0.0.1:5173). Vite proxies browser requests to Fastify on port 3001. To run the built web app locally, keep the API running, then run `npm run build` followed by `npm run preview` and open the URL Vite prints.

Fastify saves active rentals in `apps/api/data/rentals.json`. To reset the demo, stop the API, delete that file if it exists, and start the API again. The demo starts with three synthetic titles and zero active rentals.

The API claims the rental file at startup by creating the sibling directory `apps/api/data/rentals.json.lock`. This directory is reserved for the API's ownership marker and temporary saves. If startup reports that the rental file is already owned, stop the owning API instance before retrying. For a clean shutdown, press Ctrl+C in the API terminal and wait for the process to exit. The API finishes in-flight requests and pending writes before releasing ownership.

After an abrupt termination, the ownership directory can remain and may contain a temporary `rentals.tmp` file. Confirm that every API instance using the rental file has stopped, then remove any `rentals.tmp` file inside the ownership directory and remove the directory itself. Restart the API to load the last committed rental state.

## Verify

```sh
npx playwright install chromium
npm test
npm run test:e2e
npm run build
npm run lint
npm run typecheck
```

Find the check scope and browser evidence in the [testing guide](docs/TESTING_STANDARD.md).

## Repository setup

This repository uses BMad with the [POD 4 AI Foundation](https://github.com/Capco-Thailand/pod-4-ai-foundation). The Git submodule pins the shared guides and ticket workflow to a reviewed Foundation commit.

```sh
git clone --recurse-submodules https://github.com/Capco-Thailand/pod4-test-2.git
```

Cloning requires read access to both repositories. For an existing clone, run `git submodule update --init --recursive`.

- Start with [project kickoff](foundation/docs/PROJECT_KICKOFF.md) to record product scope, stack decisions, and UX references.
- Follow [AGENTS.md](AGENTS.md) for BMad skill routing and standards.
- Check the [project ticket workflow](docs/TICKETING.md) for GitHub policy setup and current status.

## BMad version

`skills-lock.json` pins BMad Core Tools and Method to the last upstream revision with the standalone `bmad-ux` skill used by the Foundation override. Update both modules together once the pinned Foundation supports the renamed UX workflow. The vendored BMad setup and render scripts inherit the parent ACL when creating staging directories on Windows.
