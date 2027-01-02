# Architecture

Opine is one Nuxt SPA and Nitro server application with one PostgreSQL database. We organize product capabilities into mostly self-contained feature modules and implement behavior as vertical slices: the code needed for a use case stays close together within its feature.

The [requirements](../requirements.md) define the product boundary, and [TODO.md](TODO.md) defines the implementation sequence. The concise contributor rules live in [AGENTS.md](../AGENTS.md).

## Feature modules

Use local Nuxt layers under `layers/<feature>/` to keep a feature's UI, endpoints, use cases, schema, contracts, and tests together. Each layer has a minimal `nuxt.config.ts` exporting `defineNuxtConfig({})`; Nuxt automatically registers local layers. The implemented layers are [authentication](../layers/auth/README.md) and [feedback](../layers/feedback/README.md). Create subsequent layers when their capabilities are implemented, without empty scaffolding in advance.

A feature represents a cohesive product capability. A Nuxt layer can assemble several closely collaborating capabilities: framework registration and domain ownership need not have a one-to-one relationship. Individual actions such as creating feedback or editing a post are slices inside a capability. Add folders and helpers only when the feature needs them.

### Creating a feature layer

From the repository root, run:

```sh
pnpm layer:new feedback
```

This uses the installed Nuxt CLI's [`nuxt add-template layer <name>`](https://nuxt.com/docs/4.x/api/commands/add-template#nuxt-add-template-layer) command. It creates `layers/feedback/nuxt.config.ts` containing `export default defineNuxtConfig({})`. Nuxt discovers the layer automatically; no root configuration change or separate package installation is needed. Use a descriptive lowercase kebab-case feature name, such as `feedback` or `team-responses`.

The native generator creates only the config. Add `app/`, `server/`, and `shared/` subfolders as their implementation begins. When generating UI files, create `app/` first: the installed CLI otherwise falls back to the older root-level layout in an empty layer. Nuxt's other generators can then create framework entrypoints inside the layer using `--cwd`:

```sh
mkdir -p layers/feedback/app
pnpm exec nuxt add-template page feedback/new --cwd layers/feedback
pnpm exec nuxt add-template api feedback/index --method post --cwd layers/feedback
```

These create `layers/feedback/app/pages/feedback/new.vue` and `layers/feedback/server/api/feedback/index.post.ts`. Keep use-case code and colocated tests outside these route directories, following the layout below. Create `server/schema.ts` when the feature needs tables and re-export them from the root schema. The generator provides a starting layout; the dependency and ownership rules below still apply during implementation and review.

Use the native generator rather than maintaining a parallel `new-layer.sh`. It refuses to overwrite an existing config unless `--force` is explicitly supplied. The old `nuxt add layer` scaffolding syntax is deprecated; use `add-template` or the project shortcut.

### Feedback capabilities

The feedback layer contains four capability groups. These establish ownership inside the existing layer; they are not separate Nuxt layers or services. Promote a capability to its own layer when its dependencies and public contract support that boundary, rather than to balance folder sizes.

| Capability      | Owns                                                                                   |
| --------------- | -------------------------------------------------------------------------------------- |
| `posts`         | Post creation, author editing, browsing, game topics, and availability checks          |
| `discussion`    | Opinions, Discussion comments, editing, reactions, and separate participation feeds    |
| `review`        | Official publication, outcome display, review queue, moderation and private inspection |
| `subscriptions` | Following, notification delivery, and private inbox/read state                         |

```text
layers/feedback/
  nuxt.config.ts
  app/
    pages/feedback/          Route entrypoints and page composition
    posts/                   Components/stories, composables, API calls, form helpers
    discussion/              Components/stories, composables, API calls, form helpers
    review/                  Components/stories, composables, API calls
    subscriptions/           Components, composables, API calls
    components/              Shared feedback text and navigation
    composables/             Shared request lifetime and in-memory write state
    api/errors.ts            Transport error decoding
  server/
    api/feedback/            Stable HTTP entrypoints
    posts/                   Creation, editing, queries, availability checks
    discussion/              create-comment.ts, edit-comment.ts, comment-queries.ts, feed, reactions
    review/                  Publication, outcome, queue, private labels
    subscriptions/           Following, notification fanout, inbox
    schema.ts                One schema for this collaborating domain
    example-data.ts          Repeatable seed data
    common/                  Server-only helpers reused across capabilities
      http.ts                Request authentication, validation and error mapping
      list-input.ts          Feedback filter parsing and validation
      resource-ids.ts        Public-ID lookups for HTTP requests
      public-id.ts           Random public-ID generation
      creation-limits.ts     Actor creation serialization and limits from existing rows
      errors.ts              FeedbackWriteError
      config.ts              Server setting validation
      database.ts            Shared transaction type
  shared/
    games/                   Selected game, topics, fields and analytics mappings
    posts/                   Post inputs and response contracts
    discussion/              Comment/reaction inputs, contribution types, feed contracts
    review/                  Official response inputs and response contracts
    subscriptions/           Follow/read inputs and inbox contracts
    input.ts                 Common validation primitives
  tests/
    posts/                   Authoring and topic browser journeys
    discussion/              Participation and contribution-type browser journeys
    review/                  Official workflow and queue browser journeys
    fixtures.ts              Shared test identities/content setup
    persistence*.ts          Cross-capability restart journey
```

`app/`, `server/`, and `shared/` describe runtime boundaries, not technical layers. In particular, `server/` means server-only code, not just database queries. Within it, `api/` is Nitro's file-based HTTP routing directory; capability folders and `common/` are our own organization. The repository's root `server/` owns application-wide infrastructure, while `layers/feedback/server/` owns feedback behavior. Its generic API catchall returns JSON 404 for unknown API routes instead of the SPA document; concrete routes and the auth catchall remain more specific.

Use responsibility names inside each capability: `comment-queries.ts` owns reads, while `create-comment.ts` and `edit-comment.ts` own their business rules, transactions, and writes. Keep SQL with its operation unless a focused helper removes meaningful duplication; there is no mandatory service/repository split. `app/<capability>/api/` contains browser HTTP clients, whereas `server/api/` receives those requests.

Keep helpers inside their capability until multiple capabilities use them; then place them in `server/common/` with an explicit responsibility name. This folder can contain database, HTTP, or pure server helpers. It is distinct from feature `shared/`, whose contracts and validation must be safe in the browser. `schema.ts` and `example-data.ts` remain at the server root as feature-wide definitions and seed data. Tests stay beside the modules they exercise, including common helpers.

Database integration tests live beside their server capability. Shared validation and pure client conversion tests are colocated with their implementation. Browser journeys that span capabilities live with the initiating workflow. All database files remain in the existing logical suites.

Page/container components compose capabilities through explicit imports and events. Component directories are registered explicitly with `pathPrefix: false`, preserving the existing distinct `Feedback*` names. Shared contracts are imported from their owning capability; there is no catch-all contract barrel.

Nuxt layers merge into a single application. They provide physical grouping, while our import and naming conventions establish module boundaries. Use distinct feature routes and component names; do not use layer precedence to override another feature's implementation. See the official [layer structure](https://nuxt.com/docs/4.x/directory-structure/layers) and [layer priority](https://nuxt.com/docs/4.x/getting-started/layers#layer-priority) documentation.

## Shared UI

The local `layers/ui/` Nuxt layer owns reusable presentation: design tokens, global document defaults, and shared controls with colocated scoped CSS and stories. It is a shared dependency of feature layers and has no dependencies on product features, server code, authentication, or data fetching. The application shell remains in root `app/`. Feedback-specific components remain in the feedback layer, even when they have Storybook stories. See [UI development](ui.md) for the component and styling conventions.

Storybook uses Vue/Vite to render the same components with deterministic props, slots, and events. It loads the UI layer's CSS directly, without starting Nuxt or PostgreSQL. Components intended for isolated stories import their Vue APIs and child components explicitly; application integration remains covered by Nuxt typechecking, builds, and browser journeys.

## Server pagination

Root [server/pagination.ts](../server/pagination.ts) owns timestamp/UUID cursors, HTTP page-size validation, cursor predicates and page-result construction. Feature parsers validate their own filters and pass only `cursor` and `limit` to `parsePaginationInput`. The shared module has no feature dependencies.

List endpoints use H3's `getValidatedQuery(event, parser)` at the request boundary before authorization. Pure parsers return typed input or throw a validation error; H3 turns failures into HTTP 400 responses. Share focused field parsing for pagination and recurring filters rather than invoking one endpoint's parser with fabricated input for another. Keep endpoint-specific allowed fields and defaults explicit. Middleware is for cross-cutting request concerns, not route-specific query contracts.

Queries call `cursorCondition(table, cursor, 'asc' | 'desc')` alongside their filters, explicitly order by `createdAt` and `id` in that same direction, and fetch `limit + 1` rows. `paginateRows(rows, limit)` returns `items` and `nextCursor`; callers retain their endpoint's response names. A cursor describes an ordering position, not a snapshot or permission grant. Authorization, archive visibility, transactions, indexes and feature-specific joins stay with the query.

The combined discussion feed keeps its bounded merge and snapshot transaction, using `cursorFor` on its last returned entry. HTTP requests default to 20 items and accept 1–50; internal reads may request additional rows for merging. Timestamp precision must match JavaScript's millisecond serialization. Keep these helpers as ordinary operations rather than a callback-driven query framework.

## Installation configuration

Community identity and rules are application-shell concerns, kept at the root rather than in a new feature layer. The server loads `config/community.json` and `config/rules.md` once at startup, validates their settings and renders Markdown with markdown-it's raw HTML support disabled. `GET /api/community` exposes the public community settings, including `statisticsPublic`, and rendered rules HTML. The root shell and public `/rules` page consume this contract; feedback contribution forms link to that page. Rendering stays on the server, and only the rendered rules use HTML insertion in Vue. Feedback content remains plain text. This requires no database table or administration editor. [Community configuration](community.md) owns file validation and deployment semantics.

## A complete request: submit a comment

The example below follows a signed-in member submitting a contribution on a post. The browser sends the post's public ID; server operations use its internal UUID. The two functions named `createComment` live on opposite sides of HTTP and have different responsibilities.

```text
FeedbackCommentComposer.vue: submit()
  → useCommentComposer.ts: submitComment()
  → app/discussion/api/discussion.ts: createComment()
  → POST /api/feedback/posts/:id/comments
  → server/api/feedback/posts/[id]/comments/index.post.ts: default handler
  → server/discussion/create-comment.ts: createComment()
  → getDatabase().transaction(...) → PostgreSQL
  ← committed { id, publicId, comment } → HTTP 201 JSON
  ← submitComment(): apply saved comment, clear form, select link, refresh feed
```

1. **Render and validate the form.** [FeedbackCommentComposer.vue](../layers/feedback/app/discussion/components/FeedbackCommentComposer.vue) binds body and contribution type to the state returned by [useCommentComposer](../layers/feedback/app/discussion/composables/useCommentComposer.ts). Its `submit()` calls `submitComment()`, which checks submission state and runs browser-safe [validateCommentInput](../layers/feedback/shared/discussion/input.ts). The component owns rendering and error focus; the composable owns the submission workflow.
2. **Send the HTTP request.** The browser's [createComment](../layers/feedback/app/discussion/api/discussion.ts) calls `$fetch` with the validated body and `POST /api/feedback/posts/<postPublicId>/comments`. It disables automatic retries. This module knows URLs and transport contracts, not SQL or authorization policy.
3. **Receive, validate, and authorize.** Nitro maps [index.post.ts](../layers/feedback/server/api/feedback/posts/[id]/comments/index.post.ts) to that route and method. The default handler validates the public-ID syntax with `feedbackResourceParam`, reads JSON with `readBody`, and applies the same `validateCommentInput` through `validated`. It then calls `feedbackActor` to require a session and the configured request origin. These boundary helpers live in [common/http.ts](../layers/feedback/server/common/http.ts); browser validation never replaces them.
4. **Resolve the resource.** The handler calls [resolvePostId](../layers/feedback/server/common/resource-ids.ts), which queries the post table for the public ID and excludes archived posts. `requireFeedbackId` turns a missing result into HTTP 404. The authenticated actor and resolved post UUID are passed to the server operation; neither comes from the submitted body.
5. **Execute the operation in one transaction.** Server [createComment](../layers/feedback/server/discussion/create-comment.ts) calls [getDatabase](../server/db/index.ts), the shared Drizzle client backed by a PostgreSQL connection pool, and opens an explicit transaction. It calls `lockActorCreations` from [common/creation-limits.ts](../layers/feedback/server/common/creation-limits.ts), then [lockPost](../layers/feedback/server/posts/workflow.ts) to lock and check the post's current availability. For opinions it rejects the post author and any existing opinion; the partial unique index also enforces one per member/post. It calls `enforceContributionLimit` from the same common module before inserting into `feedbackComment`, defined in [schema.ts](../layers/feedback/server/schema.ts). The insert supplies author, post, body, type, and ordering timestamp; the schema generates the public ID. A public-ID collision retries the insert within the bounded loop. Finally, [appendEvent](../server/events/repository.ts) writes `comment.created` using the same transaction. The operation returns `{ id, publicId, comment }`, including a public saved projection, only after commit; a failure rolls back the transaction.
6. **Return the HTTP result.** Back in the handler, `feedbackResponse` maps a known `FeedbackWriteError` to its HTTP status/message and optional `Retry-After` header. On success, the handler sets status 201 and returns the operation result, which Nitro serializes as JSON. The handler owns HTTP details; the operation owns transaction ordering and business checks.
7. **Update the browser.** `$fetch` resolves back into `submitComment()`. If its mounted request scope is still active, the composable first emits the saved comment for immediate display and opinion eligibility, then clears the form and navigates to `/feedback/<postPublicId>?comment=<commentPublicId>`, then invokes its refresh callback. Failures are decoded through [feedbackWriteError](../layers/feedback/app/api/errors.ts) and displayed without clearing the draft.
8. **Load and display the saved contribution.** [useFeedbackDiscussion](../layers/feedback/app/discussion/composables/useFeedbackDiscussion.ts) watches the selected comment and calls browser [getComment](../layers/feedback/app/discussion/api/comment-edits.ts). The [comment GET handler](../layers/feedback/server/api/feedback/posts/[id]/comments/[commentId].get.ts) resolves the public IDs and calls server [getComment](../layers/feedback/server/discussion/comment-queries.ts), which joins comment, post, and author data into a display projection. Independently, the refresh callback reloads the selected participation feed via `loadComments()` and browser `getDiscussion`. [FeedbackDiscussion.vue](../layers/feedback/app/discussion/components/FeedbackDiscussion.vue) selects the target's owning space and renders a linked opinion even outside its current page, and scrolls to it after rendering. Refresh errors have their own state, so they do not turn a committed submission into a failed write.

The operation deliberately contains both business rules and Drizzle writes. Extract a helper only when it clarifies an existing responsibility or removes meaningful duplication; do not add a service or repository wrapper just to forward a call. Simple reads may stay in pages, and a small HTTP endpoint may contain its entire operation. See [UI development](ui.md) for client workflow conventions and [feedback concurrency](feedback.md#persistence-and-concurrency) for the transaction rules.

[Input tests](../layers/feedback/shared/discussion/input.test.ts) cover validation, [discussion integration tests](../layers/feedback/server/discussion/participation.integration.ts) exercise database operations, and [participation browser tests](../layers/feedback/tests/discussion/participation.e2e.ts) cover the HTTP and UI journey. Database-backed files belong to an appropriate suite in `tests/suites.ts`.

## Operations spanning capabilities

A business use case owns its transaction, including resource ownership checks, data-consistency locks and all dependent writes. Participating functions receive that same transaction explicitly and do not open a second transaction or obtain a separate connection. Keep these functions with the capability that owns the records; use ordinary functions rather than a generic repository hierarchy.

- [Post creation](../layers/feedback/server/posts/creation.ts) calls `replacePostTags(transaction, ...)` and subscriptions' `followPost(transaction, ...)` before committing the new post.
- [Official publication](../layers/feedback/server/review/publication.ts) receives a manager-authorized request and inserts the response and calls subscriptions' `notifyFollowers(transaction, ...)`. Notification failure rolls back the response and notifications together.

These persistence helpers assume an authorized use case with the documented locks; HTTP endpoints must call the use case rather than bypassing it through a helper. Each use case opens an explicit database transaction. Common creation operations live in `common/creation-limits.ts`: serialize creations by one actor and enforce limits using existing domain rows. These functions receive the transaction and do not run callbacks. Keep ownership checks and mutations visible in execution order. Unchanged edits return the current public resource without changing its edit marker.

Read projections belong to the capability presenting the view. The discussion feed may join ordinary comments and official responses; the review queue may query posts and comments; inbox queries may join notification, response, and post tables. Keep multi-query projections in one snapshot where consistency requires it. Shared schema access is explicit and does not authorize cross-capability writes.

The feature schema, common creation helpers, and HTTP boundary remain inside this collaborating layer. Reuse recurring resource queries in capability-owned repository functions; keep one-off SQL with its use case when extraction would add no clarity. These modules are ordinary functions, with no generic repository base class or application-wide persistence facade. Capability operation imports are acyclic; queries may use the shared schema without importing another capability's mutation coordinator.

The review capability also owns whole-post lock/unlock and archive operations. Content writers check moderation state while holding the post lock; projections filter archived posts and their children, including notifications and unread counts. This does not require a separate moderation layer.

The application event log is shared server infrastructure because both authentication and feedback write events. Its append operation receives the caller's transaction and typed event data; it neither opens a transaction nor injects behavior through callbacks. Keep event construction visible beside the mutation. See [event schema and semantics](events.md).

## Dependencies and runtime boundaries

- Root `app/` owns the application shell; `layers/ui/` owns reusable presentation. Root `server/` owns database infrastructure, the shared application event log, lifecycle hooks, and operational endpoints.
- Features may consume shared infrastructure and another feature's intentional public functions or contracts. Use explicit imports and keep cross-feature dependencies acyclic. Document the public entrypoints and dependencies in a feature README when it exposes behavior to other features; no mandatory barrel or interface layer is required.
- Keep cross-feature writes behind the owning feature's operations. A cross-feature read or foreign key may reference an explicitly exported schema definition when needed. Schema access must not bypass the owning feature's authorization rules.
- Keep business logic out of globally auto-imported utility folders. Use relative imports within a feature and explicit, verified paths between modules. Verify generated aliases against the installed Nuxt version before using them for cross-feature imports.
- Browser code must never import server modules. Feature `shared/` contains only runtime-independent, browser-safe contracts or validation; it must not import Vue or Nitro runtime code, database schemas or clients, credentials, or server authorization logic.
- Root `shared/` is reserved for concrete reuse across features and runtimes. Keep code in its owning feature until sharing has a demonstrated benefit.

The separation of `app/`, `server/`, and `shared/` remains inside each feature. See Nuxt's [shared directory rules](https://nuxt.com/docs/4.x/directory-structure/shared) and [layer aliases](https://nuxt.com/docs/4.x/directory-structure/layers#automatic-aliases).

## Atomicity and authorization

Authorization is request-scoped. Read and validate the complete request, then resolve the session, enforce the configured origin, and check the route's required role before calling a use case. An authorized request may complete after its role is revoked. Subsequent requests, including retries, must authorize again. There are no transactional role rechecks or locks intended to coordinate role revocation.

Resource ownership remains part of the operation: author editing checks the resource owner, and private inbox operations restrict the recipient. Persistence helpers assume their caller has passed the HTTP authorization boundary or is a trusted operator. They do not parse sessions or decide role policy.

Transactions commit dependent database changes and their event records together. There are no write receipts or request keys. Actor creation locks serialize cooldown and contribution-limit checks with insertion, while resource locks protect edits, publication ordering and post lock/archive decisions. Retain these data guarantees independently of the request-time authorization policy. See [authentication](authentication.md#administrator-role-management) and [feedback concurrency](feedback.md#persistence-and-concurrency).

## Database ownership and migrations

Each feature defines its tables and relations in `layers/<feature>/server/schema.ts`. Root `server/db/schema.ts` re-exports them for both the shared Drizzle client and Drizzle Kit. It contains no table definitions or feature behavior. It re-exports authentication and feedback tables and the shared event-log schema.

Schema modules describe the database without opening connections. They must not import the database client, the aggregate schema, or use-case code. For cross-feature foreign keys, import the owning feature's exported schema definition directly, keeping schema dependencies acyclic. This avoids a cycle between schema assembly and the shared client.

All features use the connection pool in `server/db/index.ts`. Keep one reviewed, committed migration history under `drizzle/` because the application has one database and deploys as a unit. Follow the [migration workflow](migrations.md) for generation, application and undo; do not migrate from feature startup hooks.

## Infrastructure established in TODO #1

```text
compose.yaml                 Local PostgreSQL service and persistent volume
server/
  db/
    index.ts                 Shared connection pool and Drizzle client
    db.test.ts               Lightweight configuration and pool lifecycle tests
    db.integration.ts        Isolated database integration suite
    schema.ts                Feature schema aggregation
  plugins/database.ts        Pool shutdown hook
  api/
    health.get.ts            Application liveness
    ready.get.ts             Database readiness
drizzle/                     Application-wide migration history
```

These are shared operational concerns and remain at the root. The connection pool and operational endpoints need no feature layer. Authentication owns `layers/auth/`; feedback owns `layers/feedback/`.

## Tests and verification

Colocate Node-compatible tests with their implementation. Keep them outside framework discovery folders such as `app/pages/`, `server/api/`, `server/routes/`, and `server/plugins/`, where a test could otherwise be registered as an application entrypoint. Tests for an endpoint can live next to its use-case code or in a feature-local `tests/` directory. Shared test infrastructure and the initial application-wide browser smoke suite live under root `tests/`.

Use `*.test.ts` for lightweight Node tests, `*.integration.ts` for database integration tests, and `*.e2e.ts` for Playwright browser journeys. Lightweight tests use Node's recursive discovery without Docker or `.env` loading. Node tests run without Nuxt auto-imports or aliases; use explicit imports and Node-compatible code.

[Testing](testing.md) owns the suite-isolation, lifecycle, concurrency, and restart-scenario rules. Run lint, formatting checks, typecheck, build, and relevant tests for code changes; verify formatting and links for documentation changes.

## Documentation ownership

Keep architecture and module boundaries here. Feature READMEs list ownership and public entrypoints; link from them to canonical domain behavior rather than repeating locks, compatibility policies, and retention rules. [UI development](ui.md) owns component/workflow conventions, [Testing](testing.md) owns verification practices, and [requirements](../requirements.md) owns product scope. Contributor instructions should point to these documents. Completed implementation plans belong in Git history rather than a second set of current rules.

### Dashboard analytics read boundary

Feedback analytics lives in the feedback layer’s `shared/analytics`, `server/analytics` and `app/analytics` capability folders. One request validates filters, requires a community-manager or administrator session only when `statisticsPublic` is false, then returns overview, topic and subject rankings, period buckets and public result pagination from a repeatable-read, read-only snapshot. It uses no private review joins and changes no schema or events. The Statistics app container owns only the chart content/grouping URL state and request lifetime; it does not expose the API’s exploration filters or result list. Public feed date filtering uses its existing list endpoint independently of Statistics access. Presentation and generic metric/chart components are also used in Storybook. See [dashboard domain rules](feedback.md#feedback-dashboard).

Dashboard subject metadata is public build-time JSON, validated in feedback’s `shared/analytics/subject-config.ts` and reused by the API, presentation and Storybook. Both query aggregation and drilldowns derive source mappings from this configuration. `subject-names.ts` supplies shared literal delimiter and whitespace alphabets; configuration contains no executable expressions. See [configuration lifecycle](community.md#dashboard-subject-groups).

### Shared participation eligibility

`server/participation/` owns current posting restrictions and the restriction lookup used by auth
role grants and feedback writes. This shared infrastructure avoids an auth-to-feedback dependency.
Feedback review owns moderation transactions and private projections; auth retains role ownership.
Target-account coordination protects restriction/role eligibility and cleanup consistency, while
caller authorization remains request-scoped. See [moderation rules](feedback.md#individual-moderation-and-posting-restrictions).
