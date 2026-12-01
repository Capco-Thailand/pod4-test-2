# Project ticket workflow

Follow the [shared ticket workflow](../foundation/docs/TICKETING.md) and [ticket template](../foundation/docs/TICKET_TEMPLATE.md).

| Setting | Project value |
| --- | --- |
| Feature IDs and local paths | Use `FR-<number>`, with `docs/backlog/fr-<number>-<slug>.md` for drafts and `docs/tickets/fr-<number>-<slug>.md` for accepted tickets. |
| GitHub repository | `Capco-Thailand/pod4-test-2`. An active Issue is open and linked from the accepted ticket. |
| Ticket/UX pull request | Target `main` and use the [PR template](../.github/pull_request_template.md) with `Type: ticket/UX`. |
| Issue creation and synchronization | Once GitHub setup is verified, create or update the linked Issue manually using GitHub or `gh`. Include the accepted ticket path in the Issue and record the Issue link in the ticket. |
| Implementation preflight | Check that the accepted ticket and both Issue links are on `main`. Read the linked references and apply the shared review rules before building. |
| Implementation branch and plan | Use `implement/fr-<number>-<slug>` and `docs/implementation-plan/`. For a plan that requires approval, link the approving reviewer and approved revision in the plan or its Issue. |
| Application checks | Configure the real commands and evidence in [the project testing guide](TESTING_STANDARD.md) once the stack is selected. |

## Ticket creation flow

Follow the [shared ticket creation flow](../foundation/docs/TICKETING.md#ticket-creation-flow). Link approved UX documents and mockups from UI tickets. Create or reuse the Issue after the handoff merges. When requirements change, update the accepted ticket and synchronize the same Issue.

## GitHub setup

The local workflow caller is pinned to the Foundation submodule revision. Complete the [shared GitHub setup](../foundation/docs/TICKETING.md#github-setup) before publishing tickets. This public repository calls the reusable workflow from the public Foundation repository. Auto-merge and squash merging are enabled in GitHub settings. Ticket publishing and auto-merge remain pending until the policy test PR passes and `main` requires its check.

The policy test uses a documentation-only pull request with Type: ticket/UX. Confirm that the check requires human approval before a second maintainer reviews the current revision. A passing policy status on that revision shows the check is ready to register under the main branch rules.
