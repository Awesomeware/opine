---
name: opine-verify
description: Select and run Opine's verification checks for a change, then report evidence and gaps. Use before declaring implementation complete or when asked to validate a change.
---

# Verify an Opine change

Run commands from the repository root using the versions in `.nvmrc` and `package.json`. Read [AGENTS.md](../../../AGENTS.md) and [testing guidance](../../../docs/testing.md). This procedure selects checks; those documents own the verification policy.

## Establish scope

Inspect the requested diff, including relevant untracked files, and identify affected behavior and runtime boundaries. Use the user's comparison range when supplied; distinguish existing failures and unrelated changes from the work being verified. Read `package.json` and the relevant suite entries in `tests/suites.ts` before choosing commands. Do not invent runner flags or bypass the database-suite harness to narrow a run.

## Select checks

For code changes, run `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, and a production build, plus relevant tests. `pnpm test:e2e` already runs `pnpm build`; count that build once for the same revision.

| Change                                                      | Relevant additional evidence                                                                                      |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Pure logic or validation                                    | `pnpm test`; cover meaningful failures as well as successful results                                              |
| Queries, writes, authentication, concurrency, or migrations | `pnpm test:integration`; use the existing disposable database suites                                              |
| HTTP or application interaction behavior                    | `pnpm test:e2e`; include changed authorization and keyboard journeys where relevant                               |
| Components, stories, or UI foundations                      | `pnpm storybook:typecheck` and `pnpm test:ui`; add application E2E when integration behavior changes              |
| Schema or migration history                                 | Review SQL and compatibility using the migration guide; test affected application behavior, not migration history |
| Docker packaging or deployment tooling                      | Build the deployment image and run `scripts/test-deployment.sh` as documented in the Render guide                 |
| Documentation or instruction Markdown only                  | Check formatting and local links; review commands and policy against their canonical sources                      |

Changes spanning areas need the combined relevant checks. CI and release candidates retain the full checks in [testing guidance](../../../docs/testing.md); a scoped local run does not replace them. Markdown under `config/` is runtime content, not a documentation-only change.

## Run and assess

- Unit tests need neither Docker nor `.env`. Database integration and E2E checks require Docker; browser checks require Chromium. Follow the documented setup when prerequisites are missing.
- Database suites must use their disposable containers, never a development or production database. Integration and E2E concurrency limits apply per invocation; run these commands sequentially unless their combined resource use is deliberately accounted for.
- Read failures before rerunning. Fix failures within the authorized task and rerun affected checks. Do not weaken assertions, change expected values without evidence, or hide failed checks to obtain a passing report.
- When a prerequisite or failure cannot be resolved within scope, report the exact blocker and the resulting validation gap. Do not substitute a different database or claim an unrun check passed.
- For release verification, follow [journeys.md](../../../journeys.md) and the testing guide's deployed checks. Local success does not establish real Discord consent, hosted deployment, or operational recovery.

## Report

State the revision or working diff checked, commands and outcomes, relevant coverage, and any failures, skipped checks, or remaining uncertainty. If a failure passes on rerun, report both outcomes. This workflow does not authorize a push, release, migration against a live database, or production mutation.
