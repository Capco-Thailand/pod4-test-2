# Movie Rental

A small English-only movie rental app planned with React, Fastify, and JSON storage. See the [MVP requirements](docs/PRD.md), [stack decision](docs/adr/0001-movie-rental-stack.md), and [UX theme](docs/UX_THEME_FOUNDATION.md).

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
