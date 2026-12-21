# Opine

Opine is an open-source game feedback tool for players and community managers. It keeps individual experiences and differing views readable without requiring people to follow a debate: each other member can add one editable, categorized opinion, while questions and exchanges have a separate Discussion space open to the feedback author. Community managers can triage feedback privately and publish distinct official responses.

Its visual identity is an **O enclosing a pine tree, followed by lowercase “pine”**.

Licensed under the [MIT License](LICENSE). Third-party dependencies retain their own licenses; bundled fonts use the [SIL Open Font License](layers/ui/app/assets/fonts/README.md).

## Technology choices

- **Nuxt and Vue with TypeScript** for a client-rendered single-page application.
- **Nitro**, Nuxt's server runtime, for API endpoints and authentication in the same Node.js application.
- **PostgreSQL** for persistent application and authentication data.
- **Drizzle ORM and Drizzle Kit** for typed database access and reviewed, committed SQL migrations.
- **Better Auth** for authentication, using its Drizzle integration and database-backed sessions.
- **Discord** as the only sign-in method in the first version. Internal Opine user IDs own content and permissions; external login identities link to those users. Additional providers can be integrated later through Better Auth's provider or plugin interfaces.
- **pnpm** for dependency management, with `pnpm-lock.yaml` committed to the repository.
- **oxlint and oxfmt** for linting and formatting.

Initialized with the official `create-nuxt` minimal template and **Nuxt 4.6.4**, the latest stable release verified on 19 November 2026. Nuxt is pinned in `package.json`; exact dependency resolutions are recorded in `pnpm-lock.yaml`.

TypeScript is kept on the compatible **6.0.x** release line because the current Vue tooling does not support TypeScript 7.

## Local development

Use **Node.js 26.7.0**, pinned in `.nvmrc`, and **pnpm 12.21.0**, pinned in `package.json`.

```sh
nvm install
nvm use
pnpm install --frozen-lockfile
cp .env.example .env
docker compose up -d --wait
pnpm db:migrate
pnpm dev
```

If pnpm is not installed, bootstrap the pinned version with `npm install --global pnpm@12.21.0` after `nvm use`. Application dependencies are managed exclusively with pnpm.

For subsequent runs, `pnpm dev:local` starts PostgreSQL and Nuxt together. Use `pnpm dev:debug` with the checked-in Zed run/debug profiles for server and Vue breakpoints; see [Running and debugging locally](docs/development.md).

Install Docker Engine (or Docker Desktop) with Docker Compose before starting PostgreSQL. Compose runs PostgreSQL 18, waits for its healthcheck, and exposes it only on `127.0.0.1:5432`. The credentials in `.env.example` and `compose.yaml` are for local development only. If port 5432 is occupied, change `POSTGRES_PORT` in `.env` and the port in `DATABASE_URL` together.

Configure the Discord application and authentication secrets using [Authentication and access](docs/authentication.md), then open <http://localhost:3000>. The homepage opens the public feedback feed. Sign in to submit feedback, contribute context, a different view, a suggestion, or a question, react with Agree / Disagree, and edit your own text, topics, intent and optional contextual details. Filter the discussion by contribution type or official responses. Follow posts and read official-update notifications; community managers can publish responses and manage an internal review queue. Administrator alone does not grant community-manager permission. Share public post and comment links. Select the installation’s code-defined game package in `config/game.json` (`eqlegends` initially). See [community configuration](docs/community.md#game-package) and [Feedback](docs/feedback.md) for its topics, fields and schema. `GET /api/health` checks application liveness without a database query. `GET /api/ready` queries PostgreSQL, returning HTTP 200 with `{"status":"ok"}` when available or HTTP 503 with a generic error when unavailable. Database credentials and driver errors are never returned by this endpoint.

Edit `config/community.json` for the public game/community name and optional community link, and `config/rules.md` for Markdown rules; see [Community configuration](docs/community.md). The header identifies the community, the footer links to its website and public `/rules` page, and contribution forms link to those rules. These files are loaded from the working directory at startup; changes require a server restart, not a rebuild.

The server initializes authentication and its shared database connection pool at startup, and closes the pool during Nitro shutdown. It reads `DATABASE_URL` only on the server. Missing mandatory authentication configuration prevents startup. The liveness endpoint checks the process; readiness additionally requires the release's migration and mapped database tables/columns. Later compatible migrations are allowed. Authentication requires the configured Discord credentials and Better Auth secret. Local `.env` files are ignored by Git.

PostgreSQL data lives in the Compose-managed `postgres_data` volume. `docker compose stop` / `docker compose start --wait`, `docker compose restart`, and `docker compose down` / `docker compose up -d --wait` preserve it. After a restart, run `docker compose up -d --wait` to wait for readiness. **`docker compose down --volumes` deletes the local database permanently.** Use that only when intentionally resetting local data, then start PostgreSQL and reapply migrations. Do not change the PostgreSQL major version on an existing volume without a database upgrade or dump/restore.

For managed hosting, see [Render deployment](docs/render.md) on branch `main`. For the Linux-host alternative and portable backup/restore commands, see [Deployment and recovery](docs/deployment.md).

## Commands

| Command                                               | Purpose                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------ |
| `pnpm dev`                                            | Start the development server.                                      |
| `pnpm dev:local`                                      | Start PostgreSQL and the development server.                       |
| `pnpm dev:debug`                                      | Start PostgreSQL and Nuxt with its server inspector.               |
| `pnpm db:up` / `pnpm db:stop`                         | Start/wait for PostgreSQL / stop it while keeping data.            |
| `pnpm lint`                                           | Check JavaScript, TypeScript, and Vue script blocks with oxlint.   |
| `pnpm lint:fix`                                       | Apply automatic lint fixes.                                        |
| `pnpm format`                                         | Format source files and documentation with oxfmt.                  |
| `pnpm format:check`                                   | Check formatting without modifying files.                          |
| `pnpm typecheck`                                      | Check application, server, tests, and scripts.                     |
| `pnpm test`                                           | Run lightweight Node tests without Docker.                         |
| `pnpm test:integration`                               | Run isolated PostgreSQL integration suites.                        |
| `pnpm test:e2e`                                       | Build and run isolated Playwright browser suites.                  |
| `pnpm storybook`                                      | Develop shared and feature UI at localhost:6006.                   |
| `pnpm storybook:build`                                | Build the static component catalog.                                |
| `pnpm storybook:typecheck`                            | Check stories independently of Nuxt auto-imports.                  |
| `pnpm test:ui`                                        | Build Storybook and run isolated component browser checks.         |
| `pnpm auth:role ...`                                  | Grant or revoke privileged roles as a database operator.           |
| `pnpm layer:new <name>`                               | Scaffold a local feature layer with Nuxt's built-in generator.     |
| `pnpm build`                                          | Build the SPA and Nitro server for production.                     |
| `pnpm preview`                                        | Preview the production build locally.                              |
| `pnpm db:generate`                                    | Generate SQL migrations after adding or changing the schema.       |
| `pnpm db:seed`                                        | Add repeatable example feedback without login access.              |
| `pnpm db:seed --local`                                | Seed local manager scenarios and print temporary demo login links. |
| `pnpm db:migrate`                                     | Apply committed migrations using `DATABASE_URL`.                   |
| `pnpm backup <installation-dir> <new-backup-dir>`     | Back up PostgreSQL and installation configuration.                 |
| `pnpm restore <backup-dir> --confirm <database-name>` | Restore into an empty PostgreSQL database.                         |
| `pnpm db:check`                                       | Check migration history consistency.                               |

Oxlint checks Vue script blocks; `pnpm typecheck` also checks Vue templates.

Shared controls and CSS foundations live in `layers/ui/`, with scoped component styles and colocated Storybook stories. Run `pnpm storybook` to explore them without starting a database or signing in. See [UI development](docs/ui.md) for ownership, styling conventions, and adding stories.

## Testing

`pnpm test` runs lightweight tests without Docker. For database and browser tests, start Docker and install Chromium once:

```sh
pnpm exec playwright install chromium
pnpm test:integration
pnpm test:e2e
```

On Linux, use `pnpm exec playwright install --with-deps chromium` if browser system dependencies are missing. Testcontainers provisions a fresh PostgreSQL 18 container per logical suite; tests need neither Docker Compose nor a configured development database. Independent suites can run in parallel, with a default limit of two. See [Testing](docs/testing.md) for suite ownership, concurrency, and adding tests.

## Example data and starting over

With PostgreSQL running, add a few populated discussions:

```sh
pnpm db:seed
pnpm dev
```

Open <http://localhost:3000/feedback>. The command applies pending migrations and adds seven fictional EQ: Legends example posts about druid healing, Thrash, low-level melee damage, PoH dungeon pacing, Checkmate drops in Nek Castle, Harm Touch and Rampage, with required classification, comments covering all four contribution types, and official responses and internal review examples. Names and post titles have no example markers; official-response text still identifies fictional team messages. Repeating it preserves existing posts and any edits to the examples, including older seed content. Seed people have no login credentials; sign in with your own Discord account to participate. For the deployed installation, run the same command from the [Render application shell](docs/render.md#example-feedback).

### Local manager demo

Use `pnpm db:seed --local` to explore management without a Discord account. It adds the regular examples plus local scenarios with unlabelled feedback, a later member question after an official response, and a locked post ready to unlock. Moderation examples add Avery (banned with archived content), Casey (banned with retained content), Jordan (a seven-day timeout from initial seeding), two archived posts and an archived comment. Separate temporary login links let you inspect each restricted account. Existing content, role changes, lifted restrictions and original timeout expiry are preserved on repeat runs.

Set up `.env` from `.env.example` with a loopback `DATABASE_URL` and `BETTER_AUTH_URL=http://localhost:3000`. Set `BETTER_AUTH_SECRET` to the output of `openssl rand -base64 32`. For this local demo, `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` may both be `local-demo`; real Discord sign-in needs real credentials. The app and seed command must use the same environment.

```sh
pnpm dev:local
# In a second terminal:
pnpm db:seed --local
```

Open the printed **manager** link and confirm sign-in as Morgan. You land in `/feedback/review`, which defaults to All. Try the label filters and queue sorts, set or clear Needs action / Resolved labels individually or in bulk, and inspect member-comment counts since the latest official response. Open a post to publish an official response, change its internal label, lock/unlock it or archive it. Labels remain independent of comments and publication. Morgan has the community-manager role, which permits official actions but does not grant administrator access.

Use the printed **member** link to sign in as Alex and try ordinary participation or confirm locked-post restrictions. Signing in replaces the current browser session; use separate browser profiles to compare roles side by side. Links are single-use and expire after ten minutes; demo sessions last two hours and support normal sign-out. Rerun the command for fresh links. Leave its terminal running until you have used the links; Ctrl+C stops the temporary login helper.

The command refuses production mode, remote database hosts and non-loopback HTTP application origins. The login helper binds only to loopback and is separate from application routes. Use it only with a local development database, never a tunnel to a production database. It applies pending migrations and adds data; it does not reset anything. The ordinary `pnpm db:seed` continues to add examples without login access.

### Starting over

To start over, stop the application and confirm the database name from `DATABASE_URL` (the default local name is `opine`):

```sh
pnpm db:reset --confirm opine
pnpm db:seed
```

**Reset permanently removes all Opine data, including users, sessions, roles, feedback, follows, notifications, and configured topics.** It restores the [eighteen initial topics](docs/feedback.md#topics-and-intent), retaining the migrated schema and migration history. Sign in again and reassign administrator/community-manager roles after resetting. Reload open pages after resetting; form input is kept only in memory.

Both commands read `.env`; an exported `DATABASE_URL` takes precedence. Check its target before resetting. The confirmation must match the connected database name. Omitting confirmation prints usage and makes no changes. Unrelated tables are left alone; unexpected foreign keys into Opine tables cause reset to fail atomically.

## Database migrations

Drizzle Kit reads `.env` through `drizzle.config.ts`; an exported `DATABASE_URL` takes precedence. The server and migration commands use the same URL. The committed migrations create authentication, session, rate-limit, role, post, follow, comment, reaction, official-response and notification tables. The [EQ: Legends topics](docs/feedback.md#topics-and-intent) are bundled code, requiring no database catalog seeding. The classification cutover requires an explicit clean prototype reset; see [the cutover procedure](docs/migrations.md#classification-prototype-cutover). The contribution-type migration preserves older comments as Unspecified instead of guessing their classification. Migration `0006_remove_write_receipts.sql` removes obsolete retry bookkeeping while retaining feedback content. Later features extend this history.

Follow [Creating and undoing migrations](docs/migrations.md) for schema changes, custom SQL, review and testing. The normal sequence is `pnpm db:generate --name=describe_the_change`, review, `pnpm db:check`, then `pnpm db:migrate`.

The installed Drizzle version has no database `down` command. Unapplied local artifacts can be dropped; applied changes need either a new reversing migration or a deliberate rebuild of a disposable local database. `pnpm db:reset` preserves schema and migration history and is not a rollback. Migrations are explicit and never run automatically on server startup.

Production runs with `node .output/server/index.mjs` after `pnpm build`. Deploy `config/community.json` and `config/rules.md` separately alongside the build, under `config/` in the server's working directory; `.output/` alone is insufficient. See [Community configuration](docs/community.md#apply-settings) for the production layout. Keep the Nitro server in the deployment: the SPA will use it for authentication and database access. Supply production environment variables through the deployment environment; the built server does not load `.env` automatically. Apply committed migrations as a deployment step before starting the new server. For a local production smoke test, use `node --env-file=.env .output/server/index.mjs`, then request `/api/ready`.

## Folder structure

Opine uses feature modules with vertical slices. See [Architecture](docs/architecture.md) for ownership, dependency rules, and a worked feature example. Feature layers are added as their implementation steps begin.

```text
app/
  app.vue                    Application shell
  pages/                     Root redirect and public community rules
  components/                Application shell components, when needed
  composables/               Client-side Vue helpers
  spa-loading-template.html  Initial SPA loading state
server/
  api/                       Operational endpoints and public community configuration
  db/                        Database client, colocated tests, schema aggregation
  plugins/                   Server lifecycle hooks
layers/<feature>/            Feature modules, introduced with their implementation
  nuxt.config.ts             Nuxt layer registration
  app/                       Feature pages, components, and composables
  server/                    Feature endpoints, use cases, schema, and tests
  shared/                    Browser-safe feature contracts and validation
layers/ui/                   Shared controls, scoped styles, tokens, and stories
.storybook/                  Isolated Vue previews and component browser checks
config/                      Public community JSON configuration and Markdown rules
shared/                      Contracts genuinely shared across features and runtimes
drizzle/                     Committed SQL migrations
tests/                       Shared test harness, suite catalog, browser smoke tests
scripts/                     Operator commands and database-backed test runner
docs/                        Architecture, community setup, authentication, feedback, and tests
public/                      Static public assets
compose.yaml                 Local PostgreSQL service and persistent volume
drizzle.config.ts            Database tooling configuration
nuxt.config.ts               Nuxt application configuration
```

The tree includes planned feature locations; no empty feature layers are required. Keep credentials, database clients, and authentication configuration in server code. Node-compatible tests live alongside the code they exercise. `pnpm test` discovers lightweight tests recursively; database-backed suites are listed explicitly in `tests/suites.ts`.

## Product scope and design

- [Requirements](requirements.md)
- [User journeys](journeys.md)
- [Approved visual direction](docs/design/README.md)
- [Interaction reference](example.png) — contribution types, official-response separation, and discussion navigation; see requirements for the included parts.

The core feedback loop is implemented: proposals, typed contributions and filters, official responses, internal review queues, follows, notifications, and game-defined author-selected topics. Agree / Disagree reactions remain secondary.

CM lock/unlock and archive actions are implemented, with an internal application event log. Archived content disappears from application queries and notifications; no unarchive UI is included. Community configuration uses installation files with Markdown rules. Deployment documentation and backup/restore commands are complete, with a successful isolated restoration recorded. Local accessibility and release acceptance checks are complete. Remaining release work covers the Render deployment and hosted CI/deployment verification, real deployed sign-in and error-reporting checks, and the operator account-retention process. Follow [step 10 and the publication checklist](docs/TODO.md#10-complete-final-deployment-and-retention-checks) for the implementation sequence.

The [deferred features](requirements.md#explicitly-deferred) are outside this release, including reports, suspensions, moderation-history UI/appeals, individual contribution hiding, summaries/highlights, nested replies, duplicate handling, Discord bots and external notifications. GitHub CI and documented Render service settings are included in the deployment setup; a historical successful hosted run is [recorded](docs/render.md#historical-hosted-verification), while later releases and the remaining pilot checks require their own verification. Local validation and release-readiness checks also apply.
