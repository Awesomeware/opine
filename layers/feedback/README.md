# Feedback feature

This layer assembles four capability groups: `posts` (authoring, browsing, classification and topics), `discussion` (opinions, Discussion comments and reactions), `review` (official decisions, queue and whole-post moderation), and `subscriptions` (following and inbox). Its schema lives in `server/schema.ts`, aggregated by the root database schema. It consumes the shared database pool and auth's public identity/session entrypoints. The approved schema and local operations are described in [Feedback](../../docs/feedback.md).

## Browser workflows

Each `app/<capability>/` groups its components/stories, composables, typed API calls, and form conversions. Components render, manage focus, and emit events; composables own workflows. Common text/navigation and request/write/error plumbing stay in the shared `app/components`, `app/composables`, and `app/api` folders. Route pages compose the capabilities. See the [capability layout and transaction boundaries](../../docs/architecture.md#feedback-capabilities).

Create request scopes during setup. Mount account/resource workflows with stable identities and remount when those identities change; submission watches session changes explicitly. Each independent read stream invalidates stale results without cancelling committed server writes. Read errors and mutation outcomes remain separate, so a failed refresh can be retried without repeating a confirmed write. See [UI conventions](../../docs/ui.md).

## Server structure

`server/api/` contains Nitro HTTP handlers: parse and validate requests, resolve sessions and public resource IDs, invoke an operation, and return an HTTP response. Capability folders contain operations and queries; operations own their business checks and database transactions. For example, `server/discussion/create-comment.ts` and `edit-comment.ts` own writes, while `comment-queries.ts` owns reads.

`server/common/` contains server-only helpers reused by capabilities: HTTP handling, filter parsing, resource-ID resolution, ID generation, creation limits, errors, configuration validation, and the shared transaction type. Keep capability-specific helpers with their capability. `server/schema.ts` and `server/example-data.ts` remain feature-wide definitions and seed data. Browser-safe contracts and validators belong in `shared/`, not `server/common/`.

The browser's `app/<capability>/api/` modules send HTTP requests; `server/api/` receives them. See the [complete comment submission walkthrough](../../docs/architecture.md#a-complete-request-submit-a-comment) for the exact files and functions from the form through PostgreSQL and back to the interface.

## Public entrypoints

- `GET /api/feedback/posts` lists public posts newest first. It accepts `q`, comma-separated topic IDs (`topics`) and intent keys (`intents`), `limit` (1–50, default 20), and an opaque cursor. Search is a case-insensitive literal substring of the title, description or public contextual values, including literal `%` and `_` characters. Results contain an excerpt and public author name, without private account fields.
- `GET /api/feedback/posts/:id` returns the public post and the author's current display name. Invalid or missing IDs return 404.
- `POST /api/feedback/posts` requires a member session and the configured same-origin `Origin` header. It accepts only title, description, optional suggested improvement, and required classification. The server supplies author, identity, and timestamps. Success returns 201 with `{ id, publicId }`.

The `server/posts/` functions own post use cases. In particular, `createPost` expects an already-authenticated internal user ID and validated input; it must not be exposed directly to arbitrary client-supplied authors. Future features must preserve this boundary.

`shared/posts/input.ts` owns browser-safe post validation and limits. `shared/posts/classification.ts` owns intent choices, code-owned versioned detail templates and classification validation. `server/posts/classification.ts` verifies current catalog assignments within the use-case transaction. Each `shared/<capability>/contracts.ts` describes its serialized public responses; database types remain derived from Drizzle. Server-only `server/common/list-input.ts` validates feature filters and delegates cursor/page-size validation to root `server/pagination.ts`. Queries reuse its cursor predicates and page helpers; see [server pagination](../../docs/architecture.md#server-pagination).

Additional endpoints:

- `PATCH /api/feedback/posts/:id` accepts title, description, optional desired improvement, and optional complete classification. Omission preserves classification. Only the author may edit text, topics and contextual details.
- `GET /api/feedback/posts/:id/comments` accepts optional `type` (`same_experience`, `context`, `different_view`, `suggestion`, `discussion`), an opaque cursor, and limit (1–50, default 20). Type filtering happens before chronological pagination. Omitting type selects opinions only.
- `GET /api/feedback/posts/:id/comments/:commentId` resolves a direct comment link without loading preceding pages.
- `POST /api/feedback/posts/:id/comments` requires body text, at most 10,000 characters, and an opinion type or `discussion`. Non-author members may create one opinion per post; Discussion permits repeated comments including by the post author. Success includes the saved public `comment` alongside its IDs.
- `PATCH /api/feedback/posts/:id/comments/:commentId` accepts body and optional type; only its author may edit it. Omitted type preserves the current value; explicit NULL and conversions between opinion and Discussion are rejected.
- `GET /api/feedback/posts/:id/reactions` returns separate agree/disagree counts and the current viewer's choice.
- `PUT /api/feedback/posts/:id/reactions` accepts `kind: 'agree' | 'disagree' | null`, explicitly setting or removing the member's reaction.

Topic catalog endpoints (internal tag naming, implemented in `server/posts/tags.ts`):

- `GET /api/feedback/tags` returns `{ tags }`, including inactive entries for existing assignments. Topics have `id`, `name`, nullable `icon`, `isActive`, `version`, `description`, `group`, `templateKey` and `templateVersion`.
- `POST /api/feedback/tags` requires current administrator access and `{ name, icon?, description, group, templateKey, templateVersion }`.
- `PATCH /api/feedback/tags/:id` requires current administrator access and `{ name, icon?, description, group, templateKey, templateVersion, isActive, version }`. Omitted icons are preserved; blank or null clears them. Icons are plain text limited to 16 UTF-16 code units. Topic writes require the configured origin and request-time authorization. Names remain unique and edits require the current version.

Participation counts have one server entrypoint: [`server/discussion/counts.ts`](server/discussion/counts.ts). Call `getParticipationCounts(postId)` for all four numeric totals on an available public post. Use `participationCountFields()` when composing a query over `feedbackPost`, so totals are read in the same statement as the surrounding projection. Both helpers use the same definitions; reaction reads reuse the agree/disagree fields while retaining their viewer-choice snapshot.

`getPost(postId, viewerId, { includeCountMetadata: true })` and `listPosts({ includeCountMetadata: true, limit: 20 })` include the totals in the post query itself; `true` is the default. Pass `false` to omit both the fields and their count subqueries. Transactional callers pass `{ database: transaction }` in the same `getPost` options object. List pagination still runs as one SQL statement, without extra per-post requests.

Browser consumers get `opinionCount`, `discussionCount`, `agreeCount`, and `disagreeCount` from existing post list/detail responses, typed by `ParticipationCounts` in [`shared/discussion/contracts.ts`](shared/discussion/contracts.ts). Public lists, review queues, and dashboard rows share those post fields; avoid separate requests per row or new count SQL in feature consumers.

Post list/detail results include the selected topic catalog entries in `tags`, required `classification`, and nullable `lockedAt`. See [classification and topic rules](../../docs/feedback.md#topics-and-intent) for assignment, disabled-topic, version, and omitted-field semantics.

Cross-capability endpoints are implemented in `server/review/`, `server/discussion/feed.ts`, and `server/subscriptions/`:

- `PUT /api/feedback/posts/:id/lock` requires community-manager access and `{ locked: boolean, note?: string }`.
- `POST /api/feedback/posts/:id/archive` requires community-manager access, accepts an optional `{ note }`, and archives the whole post.
- `GET /api/feedback/posts/:id/outcome` returns only `latestResponse`, viewer `following`, `canRespond`, and `canModerate`. A locked post disables response publication without removing CM moderation controls.
- `POST /api/feedback/posts/:id/responses` requires current community-manager access and `{ body }`. It returns `{ id, publicId }`. Publication does not change the private label. Ordinary privileged comments are never automatically official.
- `GET /api/feedback/posts/:id/responses/:responseId` returns the immutable public response for direct links.
- `GET /api/feedback/posts/:id/discussion` returns opinions by default, filtered opinions for comma-separated `types` (an empty value selects none), legacy single opinion `type`, Discussion for `type=discussion`, or response history for `type=team`. It returns `entries`, `nextCursor` and `participation: { canOpine, isPostAuthor, ownOpinion, hasArchivedOpinion }`. The saved own opinion uses the public comment projection and is independent of the current filter/page. Feed and eligibility share one consistent snapshot; the spaces never merge.
- `PUT /api/feedback/posts/:id/follow` accepts `{ following: boolean }` and sets the member's subscription explicitly.
- `GET /api/feedback/notifications` is private to the session owner. It accepts `unread=true|false`, cursor, and limit; returns notifications and the owner's total `unreadCount`. `PATCH /api/feedback/notifications/:notificationId` accepts `{ read: true }` and cannot read another member's item.
- `GET /api/feedback/posts/:id/review` requires community-manager access and returns `{ label, commentsSinceResponse }`. `PUT` accepts `{ label }`, where label is `needs_action`, `resolved`, or `null`. Neither endpoint is a public post projection; changing a label does not require loading or acknowledging comments.
- `GET /api/feedback/review` requires community-manager access. It accepts `queue=all|unlabelled|needs_action|resolved` (default `all`), `sort=oldest|newest_activity|most_comments` (default `oldest`), comma-separated topic IDs (`topics`), intent keys (`intents`), literal text search (`q`), cursor and limit. Results include private labels and informational member-comment counts since the latest official response. See [the queue rules](../../docs/feedback.md#official-responses-and-following).
- `PUT /api/feedback/review` requires community-manager access and `{ postIds, label }`, using up to 100 public post IDs and `needs_action`, `resolved`, or `null`. It applies labels atomically and returns `{ updated }`, the number of changed posts.

`shared/review/input.ts` validates official response commands; `shared/subscriptions/input.ts` validates follow and read commands. All new lists default to 20 and cap HTTP page sizes at 50. Direct official links use `?response=<id>` and resolve independently of discussion filters.

All writes require a member session and the configured origin. Viewer-aware reads are `no-store`; public projections expose `canEdit` rather than user IDs. Input validators live in `shared/discussion/input.ts`; `shared/discussion/contribution-types.ts` owns type values, labels, and prompts. The page uses `?contribution=<type>` for its filter and a separate `comment` query parameter for a direct link. A linked contribution outside the selected filter is resolved independently and labelled accordingly. HTTP entrypoints use `server/common/http.ts`; post/comment editing use cases enforce ownership in their respective capability. `server/common/creation-limits.ts` owns creation serialization and limits derived from existing rows; each use case owns its transaction explicitly.

## Cross-capability operations

- Posts expose `server/posts/workflow.ts` for post locking and availability checks. Review owns private tracking in `server/review/review-queries.ts` and `server/review/update-review.ts`.
- Subscriptions expose `followPost(transaction, postId, userId)` from `server/subscriptions/following.ts` and `notifyFollowers(transaction, postId, responseId, createdAt)` from `server/subscriptions/notifications.ts`. They participate in creation/publication rather than opening their own transaction.
- Review owns publication and whole-post moderation coordination. The HTTP boundary validates the request and requires the appropriate role before invoking review or tag operations; use cases do not recheck roles mid-write. Discussion owns the exclusive participation feeds; cross-capability read projections may reference the shared schema explicitly.

These helpers are internal persistence contracts, not alternative HTTP commands. Protected read projections such as the review queue likewise require authorization at their HTTP entrypoint. Keep their preconditions in the owning use case. See [multi-capability transactions](../../docs/architecture.md#operations-spanning-capabilities) for the canonical rules.

## Domain rules

[Feedback documentation](../../docs/feedback.md) is the canonical source for schema and behavior:

- [Locking, archiving and visibility](../../docs/feedback.md#locking-and-archiving).
- [Application events](../../docs/events.md).
- [Retention and public attribution](../../docs/feedback.md#contribution-retention).
- [Discussion and reactions](../../docs/feedback.md#discussion-and-reactions).
- [Editing and failed requests](../../docs/feedback.md#editing-and-failed-requests).
- [Transactions, locks, snapshots, and ordering](../../docs/feedback.md#persistence-and-concurrency).
- [Posting limits](../../docs/feedback.md#posting-limits).

For product scope and deferred work, see [requirements](../../requirements.md) and [the implementation plan](../../docs/TODO.md). For browser state and request lifetimes, see [UI conventions](../../docs/ui.md#vue-component-readability). Verification commands and suite ownership live in [Testing](../../docs/testing.md).

## Analytics

The dashboard belongs to `app/analytics/`, with the route in `app/pages/feedback/dashboard.vue`. Its container owns URL state and request lifetimes; `FeedbackDashboard.vue` is presentation shared with Storybook. Browser-safe filter/response contracts and date/input validation live in `shared/analytics/`. `server/analytics/` owns snapshot-consistent aggregation and public result pagination, exposed through `server/api/feedback/analytics.get.ts`. This endpoint permits community managers or administrators without exposing private review data. See [dashboard rules](../../docs/feedback.md#feedback-dashboard) and the [approved visual target](../../docs/design/README.md#feedback-dashboard-target).

Subject groups are configured in `config/feedback-analytics.json`, validated by `shared/analytics/subject-config.ts` and bundled into Nuxt and Storybook. `subject-names.ts` owns the shared delimiter/whitespace rules used by exact-name validation and SQL grouping. See [operator configuration](../../docs/community.md#dashboard-subject-groups).

## Individual moderation

`server/review/moderation-actions.ts` owns atomic archival, restrictions and optional ban cleanup;
`moderation-queries.ts` owns private history/rankings, and `inspection.ts` owns read-only archive
inspection. Contracts and input validation live in `shared/review/`. The contextual controls,
workspace and inspection views live in `app/review/`; `/feedback/moderation` requires CM access.

- `POST /api/feedback/moderation/actions` accepts a validated action, target, expected restriction
  version, optional source/comment, duration, hide-all choice and private note. The server verifies
  source ownership and target eligibility. Results contain confirmed target state and affected counts.
- `GET /api/feedback/moderation/users/:id` and `comments/:id/target` resolve CM-only target context.
- `GET /api/feedback/moderation/overview` and `events` provide rankings and paginated private history.
- `GET /api/feedback/moderation/content` and `content/:id` provide CM-only retained-content inspection,
  with explicit `showDeleted=true` and bounded pagination. Ordinary reads never expose archived rows.
- `GET /api/feedback/participation` exposes only the current member's posting restriction.

Shared restriction storage and role-grant eligibility live in root `server/participation/`.
Feedback's `server/common/creation-limits.ts` serializes participation writes with moderation on
account identity before resource locks. See [moderation rules](../../docs/feedback.md#individual-moderation-and-posting-restrictions).

The moderation overview accepts `userQuery` (literal name/account search), `restriction`
(`all`, `none`, `timeout`, `ban`), `userSort` (`actions`, `timeouts`, `bans`) and `feedbackQuery`
(literal visible-title search), alongside existing range and pagination parameters. Filtering and
ranking happen before pagination. Archived feedback rows are excluded unless `showDeleted=true`.
The workspace separates Users, Feedback and Event log into one active tab and opens retained-content
inspection on demand. Event queries accept `direction=next|previous` (default `next`);
`previous` requires a cursor. Responses include `previousCursor` and `nextCursor` for bounded,
bidirectional navigation in descending timestamp/ID order.

Moderation view URLs use `tab` plus the applied API filter names: `days`, `showDeleted`,
`userQuery`, `restriction`, `userSort`, `feedbackQuery`, `userOffset`, `feedbackOffset`,
`postId`, `targetUserId`, `action`, `cursor` and `direction`. Defaults are omitted. The browser-safe
query helper owns parsing/serialization; the workspace derives applied state from the route and
keeps search drafts local. Follow the [shareable-page pattern](../../docs/ui.md#shareable-page-state)
when adding controls rather than creating a separate persisted store.
