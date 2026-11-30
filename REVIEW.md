# Codebase review

Reviewed commit: `1c60299` (`render`). Date: 2026-11-30.

## Assessment

The feature-layer structure is broadly sound. Nitro handlers generally validate requests and authorize callers, use cases own transactions, and queries select deliberate public projections. The private review boundary is implemented on the server, not merely hidden in the interface. I did not find a reason to introduce repository/service layers, a generic workflow framework, or a broad directory reorganization.

The main problems are deployment safety, request resource limits, and client state coordination. Some passing tests exercise individual operations without covering the ordering of multiple reads, mutations, pagination, and failed refreshes. Fix those behavior gaps before undertaking further structural cleanup.

Priorities below mean: **P1** — address before the next public deployment; **P2** — correctness or operational reliability fixes; **P3** — documentation/maintenance. Findings are based on inspected code; runtime reproductions are identified explicitly. The findings below retain the original review evidence; implementation status is recorded here.

## Implementation status

R1–R10 are addressed with the approved product amendments described below. R2 is resolved by the agreed maintenance exception for incompatible releases; normal automatic deployment and the pre-deploy migration command remain unchanged. The live rollout at `8a59191` completed using that procedure; see the hosted evidence below. The original findings and suggested fixes below are historical evidence, not the current product contract; [feedback rules](docs/feedback.md) describe the resulting behavior.

- R1: feedback mutation bodies are capped at 128 KiB before parsing, including chunked input.
- R2: identify schema incompatibility against the live revision before pushing, enable maintenance, drain active work and complete a backup, then use the normal pipeline and verify privately before reopening traffic. This is an operator procedure, not an automated migration gate.
- R3: official responses are independent append-only publications. Per the agreed simplification, post/comment edits use the latest authorized save; their numeric versions and conflict UI are removed. Tag administration retains version checks.
- R4: the approved replacement removes review acknowledgements entirely. Managers optionally set Needs action / Resolved labels, individually or in bulk. Labels never change automatically, and an independent manager-only count shows member comments since the latest official response. No review mode, checkpoint, or mandatory discussion loading remains.
- R5: authentication initializes at startup; readiness checks this release's required migration and schema columns, allowing later compatible migrations.
- R6: access loading, denial, and errors are distinct; failed access checks can be retried.
- R7–R8: confirmed mutations update local saved state immediately. Uncertain toggle results disable actions until reconciliation succeeds.
- R9: failed backup/restore operations retain private diagnostic files and identify the failed phase.
- R10: journeys and canonical requirements describe official responses and private review, with the amended editing behavior.

### Verification

The final implementation passed 50 unit tests, 73 disposable-database integration tests, 57 production-browser journeys (including restart persistence), and 26 Storybook component tests. Application and Storybook typechecks, lint, formatting, migration-history checks, and the production build passed. The deployment image built and passed its isolated migration, seed, readiness, authentication, and public-route smoke checks. The local development database was backed up and migrated. These changes were subsequently pushed and deployed at `8a59191`; see the [hosted maintenance-release evidence](docs/render.md#review-fixes-and-maintenance-rehearsal--2026-11-30).

### R2 release policy

The approved policy keeps ordinary releases automatic after CI passes. Only changes incompatible with the live revision require the [breaking-change maintenance procedure](docs/render.md#breaking-change-releases), unless they can be split into compatible releases whose prerequisite code is confirmed live. Review all pending migrations before pushing; the upgrade included incompatible migrations `0012`, `0013`, and `0014`.

The procedure and agent convention are documented. No deployment registry or automatic migration gate was added. The operator must enable maintenance, drain active work and finish a backup before pushing, retain maintenance during deployment and private checks, and keep it enabled on failure until repair or recovery succeeds. Application-only rollback cannot reverse incompatible schema changes. The live rollout completed with maintenance, a verified backup, private checks and public HTTPS verification; see the hosted evidence linked above.

## Findings

### R1 · P1 · Request bodies are fully buffered before their size is bounded

**Location:** [post creation handler](layers/feedback/server/api/feedback/posts/index.post.ts#L6), with the same pattern in other feedback mutation handlers.

Handlers call `readBody(event)` before validating field lengths or resolving the caller. There is no application-wide request byte limit in the repository. The installed H3 1.15.11 implementation collects incoming chunks and concatenates them before parsing; field validation cannot protect that allocation. An unauthenticated caller can send large fixed-length or chunked requests, consuming memory and parsing CPU before authentication or contribution limits take effect. Concurrent requests make this particularly relevant to the configured 512 MB instance.

**Evidence:** Application and installed dependency source inspection (`h3/dist/index.mjs`, `readRawBody`, around lines 419–430). No memory-exhaustion attack was run, and an external proxy limit was not assumed.

**Recommended fix:** Enforce a byte cap before full buffering, covering both `Content-Length` and actual streamed bytes. Return 413 for excess input. Put this in a focused shared request-boundary helper or middleware; retain validation-before-authorization ordering for accepted bodies.

**Regression coverage:** Anonymous oversized JSON and chunked requests must receive 413 without invoking the use case. Normal maximum-length Unicode content must still fit the chosen byte limit.

### R2 · P1 · Automatic deployment applies a schema incompatible with the running revision

**Location:** [Render deployment configuration](render.yaml#L13), [migration 0012](drizzle/0012_private_feedback_review.sql#L17), [deployment contract](docs/render.md#L41).

The Blueprint enables checks-pass automatic deployments and unconditionally runs migrations before starting the replacement application. Migration 0012 drops columns used by the previous revision. The repository itself documents that the old application can continue serving during pre-deploy and cannot operate against this migrated schema. Passing CI does not stop that old process.

**Trigger and impact:** Pushing this revision to the configured deployment branch can break feedback requests while the old revision remains live. If replacement startup fails, the old revision remains incompatible; redeploying its image does not restore the removed columns. Existing smoke tests only start the new image against its expected schema.

**Recommended fix:** Use an explicitly controlled maintenance rollout that stops the old application before migration, or stage the removal after a compatible code release. A documentation warning alone does not gate the configured automatic path. Account for required defaults and writes as well as reads when designing an overlapping deployment.

**Regression coverage:** Exercise the old/new schema overlap, or record and test the maintenance procedure and failed-replacement recovery. No production deployment was attempted during this review.

### R3 · P2 · Publication can adopt a concurrency version without showing the corresponding response

**Location:** [initial outcome loading](layers/feedback/app/review/composables/useOfficialPublication.ts#L54), [review loading](layers/feedback/app/review/composables/useOfficialPublication.ts#L186), [review mutation result](layers/feedback/app/review/composables/useOfficialPublication.ts#L220).

There are two paths to the same defect:

1. Initial loading fetches the public outcome, then fetches the private review version. If another manager publishes between those requests, the form receives the new version while displaying the old response. Its next publication passes the version check without presenting the intervening response.
2. A stale private-review action returns 409. Reloading private review correctly leaves the publication baseline unchanged, but the next successful review action unconditionally assigns its returned version to `form.version`. That advances the publication baseline without loading or acknowledging the newer official response.

**Evidence:** Both paths were reproduced in a browser against the built application with mocked API responses and captured publication payloads. The initial-load path sent version 2 with the old outcome; the review-action path sent version 3 without fetching the newer response. No database writes were needed.

**Recommended fix:** Tie the publication baseline to the outcome the manager actually reviewed. Use consistent version-first reads or an authorized coherent snapshot, and do not advance a stale publication baseline through an unrelated private-review action. The existing conflict-loading path already recognizes the version-first ordering requirement.

**Regression coverage:** Interleave another publication between initial reads; separately exercise review conflict → reload private review → mark reviewed → publish. Both must require review of the intervening public response.

### R4 · P2 · Marking review handled can clear comments absent from the displayed discussion

**Location:** [global review checkpoint query](layers/feedback/server/review/review-queries.ts#L56), [review submission](layers/feedback/app/review/composables/useOfficialPublication.ts#L220), [paginated discussion](layers/feedback/app/discussion/composables/useFeedbackDiscussion.ts#L36).

The private endpoint returns the latest eligible comment in the entire post. The review controls submit that identifier independently of the discussion's loading, errors, filters, and pagination. A manager viewing the first 20 entries, or only official responses, can mark all later member comments handled without loading them. The backend's unchanged-checkpoint check prevents arrivals after the private read; it does not prove that the checkpoint's content was presented.

**Evidence:** The stale-review recovery path also reloads only private metadata after a new-comment conflict, allowing a second acknowledgement without fetching that comment. Browser mocks confirmed that the review button remains usable with no rendered discussion entries and a continuation cursor, and submits the unseen comment identifier supplied by the private endpoint.

**Recommended fix:** Make the acknowledgement scope explicit. Prefer a review-specific view of outstanding contributions and acknowledge the loaded checkpoint. If the intended action is deliberately “mark everything handled,” show that scope and any unloaded contributions explicitly rather than implying the visible discussion was reviewed. This does not require tracking whether someone literally read each word.

**Regression coverage:** More than one page of comments, contribution filters, and failed discussion loading. Handling visible work must not silently clear undisplayed follow-up.

### R5 · P2 · Readiness can accept a release that cannot serve authenticated application routes

**Location:** [readiness handler](server/api/ready.get.ts#L6), [lazy auth initialization](layers/auth/server/auth.ts#L66), [Render health check](render.yaml#L15).

Readiness only runs `SELECT 1`. Mandatory authentication configuration is checked lazily on the first auth request, and the check does not establish that the database has the application's schema. A reachable empty or wrong database therefore passes, as does a process whose auth initialization fails. Public feedback reads also resolve a viewer, so this is not limited to the sign-in screen.

**Runtime reproduction:** Started the production build against disposable PostgreSQL with `DISCORD_CLIENT_ID` omitted. `/api/ready` returned `200 {"status":"ok"}` while `/api/auth/get-session` returned 500. The database was unmigrated and still passed readiness. The process and container were removed afterward.

**Recommended fix:** Validate mandatory configuration at startup and check the required schema capability/version before accepting readiness. Keep liveness cheap and separate. Preserve sanitized client errors while retaining useful operator diagnostics.

**Regression coverage:** Missing mandatory auth settings and missing/outdated schema must fail startup or readiness; a fully configured, migrated installation must pass.

### R6 · P2 · A transient access-check failure is presented as lack of manager permission

**Location:** [navigation access state](layers/feedback/app/composables/useFeedbackNavigation.ts#L25), [review route gate](layers/feedback/app/pages/feedback/review.vue#L15).

The access request catches failures and leaves `manager=false`. The review page uses that navigation hint as its rendering gate, showing “Sign in with a community-manager account” without a failure state or retry. A transient access endpoint failure therefore locks an already signed-in manager out of the queue until remount/reload. The comment that protected pages provide an explicit retry is no longer true for this route. While the request is merely pending, the same false permission message can flash.

**Recommended fix:** Represent loading, denied, failed, and authorized access separately. Give the protected route a retry path, and keep navigation hints from becoming the sole owner of page access state. Server authorization remains authoritative.

**Regression coverage:** Fail the access request for an authenticated manager, retry successfully without changing account, and verify that the queue becomes available. Pending access must not render a definitive denial.

### R7 · P2 · Successful follow/reaction writes leave stale, actionable toggle state when refresh fails

**Location:** [following workflow](layers/feedback/app/subscriptions/composables/useFeedbackFollowing.ts#L24), [reaction workflow](layers/feedback/app/discussion/composables/useFeedbackReactions.ts#L54).

Both workflows discard the confirmed mutation result and rely on a subsequent GET to change the displayed state. If Follow succeeds but outcome refresh fails, the enabled control still says Follow and sends `following:true` again instead of allowing Unfollow. Reaction toggles similarly calculate the next action from stale `mine` state. An uncertain write followed by a failed reconciliation also leaves controls based on an unverified state.

**Evidence:** A browser mock reproduced two successive `{following:true}` writes despite the first succeeding. The equivalent reaction path was confirmed by code inspection. Existing reaction uncertainty coverage exercises a lost write response followed by a successful refresh, which does not catch this failure combination.

**Recommended fix:** Apply confirmed requested state immediately, using explicit typed mutation results where appropriate. Refresh aggregate data independently. If the write outcome is uncertain and reconciliation fails, mark the state unknown and disable stale toggles until it can be resolved.

**Regression coverage:** Successful PUT followed by failed GET must retain the confirmed selection and allow the correct inverse action. Also cover an uncertain PUT plus failed GET.

### R8 · P2 · Successful edits reopen from stale content when the follow-up read fails

**Location:** [post editor save](layers/feedback/app/posts/composables/usePostEditor.ts#L81), [comment editor save](layers/feedback/app/discussion/composables/useCommentEditor.ts#L60), [post page save handling](layers/feedback/app/pages/feedback/[id].vue#L57).

The edit composables await a successful mutation but return only `true`, discarding the returned version. Parents close the editor and refetch. If that read fails, old text and old versions remain visible; reopening the editor starts from that stale resource and produces an avoidable conflict on the next save. The post page only renders its read error when there is no existing post, so this refresh failure can remain invisible.

**Evidence:** Confirmed by tracing mutation responses, saved events, parent refreshes and error rendering. This scenario was not browser-reproduced during this review.

**Recommended fix:** Return confirmed saved fields/version through the saved event and update the displayed resource immediately. Where the server normalizes fields or determines edit markers, include those authoritative values in the mutation contract. Treat optional refresh failures as separate, visible read errors. This is the same confirmed-write principle as R7, applied to editable resources.

**Regression coverage:** Successful PATCH followed by failed GET must show the saved content and reopen with its confirmed version, for both posts and comments.

### R9 · P2 · Backup and restore commands discard the cause of operational failures

**Location:** [backup command](scripts/backup.sh#L35), [restore command](scripts/restore.sh#L51), and restore preflight queries.

PostgreSQL stderr is redirected to `/dev/null`; only a generic shell trap survives. There is no protected diagnostic file. During recovery an operator cannot distinguish client/server version mismatch, corrupt archive, missing permissions, connection failure, or disk exhaustion from the command's output.

**Runtime reproduction:** Ran the backup script against temporary dummy installation files with a stub `pg_dump` emitting a version-mismatch diagnostic and exiting 1. Only “Backup failed. The destination may be incomplete…” remained. Temporary files were removed.

**Recommended fix:** Capture native diagnostics in an operator-only file with mode 0600 and report its path, or safely redact them while preserving actionable error categories. Do not solve this by exposing credentials or private data in application responses or public logs.

**Regression coverage:** Failed dump/restore preserves useful diagnostics without publishing a successful archive or exposing secrets.

### R10 · P3 · The release walkthrough still describes the removed public-status model

**Location:** [user journeys](journeys.md#L23), especially V1-J09, J12, J13, J16 and [pilot steps 3–6](journeys.md#L53).

The active walkthrough still asks reviewers to distinguish Planned/Delivered outcomes, change status, use a New/status-filtered queue, and generate follow-up relative to the last response. These instructions contradict the current requirements and implementation. They also omit the new private-data boundary. Historical acceptance records can remain historical; the active walkthrough should not.

**Recommended fix:** Update the journeys to official-response indicators and explicit private review checkpoints, including a non-manager network-response check. Link detailed domain rules instead of repeating a second lifecycle specification. Reconcile completed hosted-deployment evidence with the still-open entry in `docs/TODO.md` separately, without treating that as proof that the other pilot gates are complete.

**Regression coverage:** Walk through the current steps against the application and check local document links.

## Structural recommendations

- **Split ownership inside `useOfficialPublication`, not the whole application.** It currently owns public outcome loading, response editing, publication conflicts, private review loading, checkpoint writes, and authorization-loss cleanup. R3 and R4 are concrete consequences of the interactions between those responsibilities. Separate focused publication and private-review state after adding the regression cases, with explicit version/checkpoint handoffs. Avoid a generic workflow abstraction.
- **Preserve the current server use-case model.** SQL beside the operation, explicit transaction ownership, typed event metadata, and small HTTP handlers are appropriate here. More service/repository forwarding layers would add indirection without fixing the identified problems.
- **Extend tests around failure ordering.** Existing isolated database suites, privacy assertions and browser journeys are useful. Prioritize interleaved reads, successful-write/failed-refresh behavior, unloaded discussion, startup configuration and deployment overlap over additional happy-path duplicates.

## Scope and verification

Reviewed the feature architecture and documentation; feedback HTTP handlers, use cases, queries, schema and shared contracts; frontend composables/components and UI primitives; authentication, root server infrastructure, operational scripts, deployment configuration and test infrastructure. Parallel review passes covered approximately 66 feedback production files and 39 platform/configuration/test files, alongside approximately 45 frontend/UI/auth-client files and related contracts/tests. This was a broad source review, not a penetration test or a guarantee that every execution path is defect-free.

Fresh checks during this review: `pnpm lint`, `pnpm test` (**43 passed**), and `pnpm typecheck` passed. Targeted isolated/mocked reproductions are recorded above. The preceding implementation turn also passed 70 integration tests, 50 application browser checks, 25 Storybook UI checks and a production build on the reviewed code; those suites were not rerun wholesale for this documentation-only review. Passing checks do not cover the new failure scenarios identified here.

Recommended order: R1–R2 before deployment; R3–R4 for manager correctness; R5–R8 for startup and client recovery; R9 for operational diagnostics; R10 for the active acceptance walkthrough. Add the relevant regression tests before refactoring the affected state ownership.

No application fixes, live deployment, production mutation or dependency changes were made as part of this review.
