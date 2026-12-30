# Testing

Use the Node and pnpm versions pinned in `.nvmrc` and `package.json`.

| Command                    | Scope                                                  | Requirements                        |
| -------------------------- | ------------------------------------------------------ | ----------------------------------- |
| `pnpm typecheck`           | Application, server, Vue templates, tests, and scripts | Installed dependencies              |
| `pnpm test`                | Lightweight `*.test.ts` tests discovered by Node       | Installed dependencies              |
| `pnpm test:integration`    | Database integration suites                            | Running Docker-compatible runtime   |
| `pnpm test:e2e`            | Production build and Playwright browser suites         | Docker runtime and Chromium         |
| `pnpm test:ui`             | Storybook build and component browser checks           | Installed dependencies and Chromium |
| `pnpm storybook:typecheck` | Standalone component/story TypeScript checks           | Installed dependencies              |

`pnpm typecheck` first generates/checks Nuxt types, then checks `tsconfig.tests.json` for operational scripts, root and feature test code, and the application Playwright configuration. Browser callbacks use DOM types. Storybook retains its separate component/story typecheck.

Install the browser with `pnpm exec playwright install chromium`. On Linux, `pnpm exec playwright install --with-deps chromium` also installs required system packages when needed. Docker Compose is for local development and is not needed for tests. The first database-backed run downloads the PostgreSQL image if it is not cached.

## Continuous integration

[GitHub Actions](../.github/workflows/ci.yml) runs on pushes to `main` and pull requests targeting `main`. Its single `Verify` job uses the pinned Node and pnpm versions on an Ubuntu runner with Docker, installs Chromium and its system dependencies, then runs lint, formatting, both typechecks, migration-history checks, unit tests, database integration tests, production-build/browser journeys, Storybook/component checks, and the deployment Docker build.

The workflow requires no deployment credentials, real Discord credentials, or shared database. Database suites use the same disposable containers and concurrency limit as local runs. Integration and browser commands run sequentially, so their container limits do not overlap.

After building the deployment image, `bash scripts/test-deployment.sh opine:ci` verifies the shipped image against its own fresh PostgreSQL 18 container and private Docker network. It runs migrations twice, seeds only that isolated database, starts the application, and checks its HTTP responses before cleaning up. This exercises the image's migration/operator tooling and runtime files as well as the compiled application.

Configure Render's **After CI Checks Pass** for the connected branch before enabling automatic deployments; see [deployment](deployment.md). Markdown-only changes outside `config/` skip the workflow; Markdown under `config/` is runtime content and triggers the full pipeline. Any non-Markdown change also triggers it. Once triggered, keep the checks in one required workflow without conditional test skips, `continue-on-error`, or automatic cancellation of older runs. Render must receive a successful complete run before automatically deploying; a documentation-only change with no checks does not automatically deploy. See the [Render CI policy](render.md#ci-and-deployment) for the path filters and deployment implications. A failed step fails the job; subsequent dependent steps do not run. Repository branch protection should require `Verify` before merging.

## Suite isolation and resource limits

A **logical suite** is an entry in [tests/suites.ts](../tests/suites.ts), potentially containing multiple related files. The database-backed runner starts one fresh PostgreSQL 18 container per suite, applies committed migrations from `drizzle/`, and passes its generated connection URL to that suite's test process. It overrides any inherited `DATABASE_URL`; the development database is never used. Authentication suites receive generated test secrets and dummy Discord credentials; E2E uses its assigned server origin for authentication. Containers use dynamically assigned ports and are stopped after their suite finishes, including test failures.

Independent suites can run in parallel because they have separate databases. At most two suites run concurrently by default. Set a positive integer to change that limit:

```sh
OPINE_TEST_SUITE_CONCURRENCY=1 pnpm test:integration
OPINE_TEST_SUITE_CONCURRENCY=2 pnpm test:e2e
```

The limit applies per command invocation. Running both commands simultaneously can therefore use up to four PostgreSQL containers. Testcontainers also runs its small Ryuk cleanup helper, so the suite limit is not a limit on all Docker containers.

Tests within a suite run serially: Node uses `--test-concurrency=1` and Playwright uses one worker. Files in the same suite share a database, so tests must clean up their own data and avoid depending on another test's execution order. Keep the suite catalog small and cohesive; add related files to an existing suite before creating a new isolation boundary.

The local-demo browser suite owns a separate database because it exercises the complete seeded dataset and temporary login helper. It verifies browser login, manager queues and moderation without affecting the application suite’s persistence handoff.

Each E2E suite also starts its own built Nitro application on a dynamically assigned localhost port. Playwright shuts down that server before the runner stops PostgreSQL. Existing development servers are not reused. Run E2E tests through `pnpm test:e2e`; the runner supplies the required `OPINE_TEST_*` configuration. Failure traces and browser screenshots are saved under `test-results/<suite-name>/<phase>/`.

An E2E suite can declare `restartFiles` for a second phase. After its ordinary tests finish and Playwright stops the app, the runner restarts the same PostgreSQL container, refreshes its potentially changed mapped port, and launches a fresh app process at the same public origin. A dedicated persistence scenario creates the posts, sessions, follows, comments, reactions, official responses, and notifications for this phase, then records a small private handoff manifest in a temporary directory removed in the runner's `finally` block. Ordinary journeys clean up their own data; restart assertions do not depend on their interaction counts or incidental versions. The verification phase deletes the retained scenario rows. The E2E server uses a one-hour post cooldown so restart assertions are independent of suite speed; integration tests exercise the default 60-second cooldown and expiry. No extra database container is started for this check. The restart test clears only incidental authentication rate-limit buckets accumulated by the main phase on its shared loopback address. Saved sessions, content, moderation state and row-based feedback cooldowns remain intact; production rate limits are unchanged.

## Moderation and event-log regression coverage

Keep moderation tests in the existing feedback integration and application browser suites. Cover CM-only lock/unlock/archive actions and administrator-only denial; readable locked content with rejected edits, comments, reactions and official workflow changes; unlocking; and following while locked. Check archive visibility for public/CM queries, direct child links, inbox rows and unread counts, with no lock/archive alerts or archived-post publication/fanout. Verify persistence while retaining stored content.

For the event log, verify mutation/event atomicity, typed metadata without text snapshots, human and system actors, restrictive actor deletion, and no duplicate events for unchanged operations. Test cleanup removes its event fixtures before deleting referenced users. Reset checks include log removal; migration checks preserve existing content. These tests use existing suite containers, never the development database.

## Community configuration coverage

Lightweight tests cover configuration files, missing or invalid settings, unsafe or credential-bearing community URLs, and Markdown rendering with raw HTML disabled. Browser checks use isolated configuration files with the built application to verify the configured name and link, public rules navigation, links from contribution forms, and rendered Markdown. Keep these checks in the existing application browser suite; configuration does not need another database suite or container.

## Backup and restoration coverage

The existing `database` suite exercises the operator backup and restore scripts against a fresh target database in its own container. Test-only PATH wrappers stream archives through the container's native PostgreSQL tools; the host needs Docker but no PostgreSQL client installation. Checks compare every application row and migration-history row, configuration and secret files, restored sessions/roles, and lock/archive application reads. They also cover private backup permissions, existing destinations, confirmation failures, occupied targets and failed-restore rollback. No additional suite or PostgreSQL container is created.

The [restoration evidence](deployment.md#restoration-evidence) also records a successful production-server smoke rehearsal against a restored installation.

## Current coverage

- Moderation workspace checks cover literal server-side user/title filters before pagination,
  effective restriction status, count ranking and archived-title privacy. Browser journeys exercise
  the three tabs, keyboard navigation, count drill-downs, paging and retained-content inspection.
  Pure table stories cover dense rows, long identities, sorting, private-note disclosures, empty
  states and narrow layouts in light/dark palettes.

- Dashboard analytics uses the existing feedback integration and application browser suites. Coverage checks exact named-subject and bug/feedback-bucket drilldowns, whitespace/case normalization, class combinations, UTC boundaries, pagination, edits and archive exclusion, public-only projections, public anonymous/member access, configured CM/admin-only access and role revocation, URL history, retry and superseded responses. Storybook uses the production metric/chart/dashboard components and covers empty/error states, keyboard focus through loading and narrow layouts.

- Topic classification is covered within the existing feedback integration and application browser suites: package selection, required topic/intent, rejection of unknown games/topics/fields and retired template metadata, atomic edits, ephemeral forms, lost replies, and persistence after restart. Upgrade checks cover the deployed schema to game packages: built-in mapping, archived posts, custom-assignment failure, catalog/event retirement and readiness game mismatch. Tests for retired catalog administration and intermediate template formats are removed; committed migration history remains unchanged. Reset/seed checks require no catalog rows.

- Participation browser checks cover separate feeds, own-opinion editing outside the current page, author Discussion, invalid/duplicate opinion requests, opinion drafts and delayed saves, confirmed opinion/Discussion display when refresh fails, pagination, direct links and keyboard navigation.

- Catalog-choice checks cover reusable single/multiple chip selection, case-insensitive uniqueness, limits, IME, pending text, pointer removal, legacy unavailable values, and punctuation-safe dashboard subjects. Existing application journeys cover class/zone create-edit-reload and server rejection before authentication; existing database suites cover legacy reads and canonical seeds. No additional suite database is needed.

- Isolated Storybook checks exercise shared controls and representative feedback presentation without a database or Nuxt server. Checks include keyboard contribution and topic and intent selection, topic-change discard confirmation, stable response links, official-response indicators, and long content at narrow widths. Stories cover supported states with deterministic data; see [UI development](ui.md). These checks complement the application journeys and do not establish screenshot regression baselines.

- Lightweight tests cover database configuration, pool lifecycle, suite scheduling, the independent role permission matrix, safe auth diagnostics, and feedback/filter/participation/official-workflow validation.
- The `database` integration suite covers real queries, reconnecting after pool shutdown, migration history and reapplication, and test-data persistence across connections. It also exercises the example-data/reset CLI, concurrent and repeated seeding, preservation of existing content, reset confirmation failures, full application-data removal, and reseeding. Destructive checks use only its disposable database; fresh-schema checks use another database in that same container.
- The `authentication` integration suite covers Discord callbacks with controlled provider responses, internal identity persistence, rejected implicit linking, OAuth state, session expiry/revocation/sign-out, role persistence, concurrent role mutations, the operator CLI, and HTTP rate limits. Browser checks verify that role authorization happens after reading the complete request body.
- The `feedback` integration suite covers atomic post/follow rollback, author privacy, restrictive deletion, topic filtering, literal search, exact pagination, concurrent post cooldowns and row-based creation limits, author-only edits, conflict detection, reaction changes, contribution-type filtering before pagination, type edits, one opinion per non-author member including concurrent requests, independent Discussion, rejected space conversions, guarded prototype cutover, rejected body-only creates, and preserved omitted fields. Official-workflow tests cover atomic response/private-version/notification rollback, concurrent managers, private review conflicts, subscription changes, private inbox pagination/read state, topic filtering and review-queue follow-up rules. Privacy tests cover anonymous, member, administrator-only, manager and revoked-manager callers; public payloads omit private review data and private endpoints reject unauthorized callers. Explicit review handles follow-up without notification and rejects unseen newer comments.
- The `application-smoke` browser suite checks the rendered page and database readiness, Discord redirect initiation, session reload/sign-out, server authorization boundaries, CSRF protection, and rejection of forged rate-limit IP headers. Request-time authorization tests let an authorized publication finish after revocation and reject its subsequent retry. Role requirements for official writes and review queues are verified at HTTP boundaries. It also covers feedback publication, discarding unsaved forms on reload/navigation, public links, filtering, pagination, mobile overflow checks, comments and direct links, edit-conflict review, uncertain responses without automatic mutation retries, official response publication, follow notifications, queue authorization, and the database/app restart phase.

Migration checks share a small test-only helper for temporary database lifecycle and applying migration ranges; each test keeps its SQL setup and assertions visible. They apply the committed authentication and feedback schema to fresh databases. The contribution-type upgrade test also creates a temporary database inside the existing feedback suite container, applies migrations through the untyped-comment schema, seeds an old comment and receipt, then applies the new migration. It verifies the historical migration preserves the original content and receipt and sets the new type to NULL, then drops that temporary database. A separate current-upgrade check verifies receipt removal retains posts, comments, follows and cooldown timestamps. The official-workflow upgrade test similarly verifies existing posts and comments retain their text, versions, and follows while receiving the initial workflow version. No extra container or development database is used. Auth tests use a small feature-owned `createMember` factory that creates genuine database identities and signed sessions; it is guarded against use outside the isolated test database. Browser tests do not require real Discord credentials or introduce a test-only login endpoint. A real Discord consent round trip remains a deployment check; see [Authentication](authentication.md).

## Accessibility and release verification

The application suite includes [accessibility journeys](../tests/e2e/accessibility.e2e.ts) for semantic landmarks, keyboard navigation, focus after route/editor/moderation changes, field descriptions, required controls, retained invalid input and a narrow moderation view. Related feature tests cover keyboard pagination and sign-out. Storybook checks native controls, associated errors, labels and status presentation. Keep these in the existing suites; accessibility does not need a separate database container.

The [local acceptance record](release-acceptance.md) maps the pilot journeys to test evidence and records accessibility findings, contrast measurements and limitations. Follow the [UI conventions](ui.md#accessibility) when adding or changing interfaces. Automated scans complement keyboard/visual checks and require review of findings; they are not proof of complete accessibility.

Remaining deployed verification is tracked in [step 10](TODO.md#10-complete-final-deployment-and-retention-checks): real Discord consent/sign-in, session reload and sign-out on the HTTPS origin, private operational error reporting, and the operator retention process. Repeat the documented restoration drill for the release installation and retain its evidence; the completed local check and restart checks do not validate that installation.

Run the full local checks and [pilot walkthrough](../journeys.md#pilot-walkthrough) for subsequent release candidates and update the record. CI runs the automated checks; the deployed walkthrough remains an operator check.

## Adding tests

Keep feature tests inside their layer, near the behavior they verify and outside Nuxt route or plugin discovery folders. Feedback server tests are grouped under `server/{posts,discussion,review,subscriptions}/`; browser journeys under `tests/{posts,discussion,review}/` follow the initiating capability, including cross-capability journeys. Shared validation tests live beside `shared/<capability>/input.ts`. Moving tests into capability folders does not create new logical suites or containers. Use these suffixes consistently:

- `*.test.ts`: lightweight tests, discovered automatically by `pnpm test`; no Docker or `.env` loading.
- `*.integration.ts`: Node database tests; add the file to an integration suite in `tests/suites.ts`.
- `*.e2e.ts`: Playwright journeys; add the file to an E2E suite in `tests/suites.ts`.
- `*.stories.ts`: colocated Storybook examples. Component browser checks live in `.storybook/tests/*.ui.ts` and run with `pnpm test:ui`; they are independent of database suites and Node test discovery.

Node's default discovery also treats names such as `test-*.ts` as tests. Name executable helpers `run-*.ts`, as in `scripts/run-database-suites.ts`, so `pnpm test` does not execute them accidentally.

Keep test objects deterministic, with small feature-owned factories when domain objects arrive. Use direct assertions for simple outcomes and authorization decisions. Negative validation tests start with valid input and invalidate one field at a time; assert the intended field error so another invalid field cannot mask a regression. Split long journeys by behavior within the existing suite rather than adding containers. Introduce snapshots for substantial, stable outputs when they add useful coverage, and review updates as code changes.

Node's existing test runner supports `t.assert.snapshot(value)`. When snapshot tests are introduced, create or update their baselines explicitly with:

```sh
pnpm test --test-update-snapshots
```

Commit the generated snapshot files with their tests. Ordinary test runs must compare against those baselines without updating them.

For code changes, run lint, formatting checks, typecheck, build, and the relevant test commands. See [Architecture](architecture.md#tests-and-verification) for ownership and runtime boundaries.
