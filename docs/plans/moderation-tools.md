# Convenient moderation and moderation history

Status: first moderation slice implemented and verified locally; ready for manual review. Remaining scope is tracked below; no deployment is authorized.

## Outcome and scope

Give community managers a quick way to remove one disruptive contribution, restrict its
author, record why, and review or reverse user restrictions without sacrificing the rest
of a feedback conversation. Moderation must preserve room for criticism and disagreement.

The requested scope is individual opinion/Discussion deletion, configurable timeouts,
posting bans, optional moderator comments, a moderation event log, and a dashboard of
actions by feedback and user. Deleted content remains archived in the database, and CMs
can explicitly reveal it with a **Show deleted** checkbox. This plan replaces the corresponding deferrals when
implemented; it does not claim that existing requirements already support these actions.

Canonical context: [requirements](../../requirements.md), [journeys](../../journeys.md),
[feedback rules](../feedback.md), [authentication](../authentication.md),
[events](../events.md), [architecture](../architecture.md), and [UI conventions](../ui.md).

## Proposed product decisions

These defaults make the implementation concrete. They are proposals rather than additional
user instructions; promote them into the canonical documents with the implementation.

### Authority and restriction scope

- Community managers own every moderation write, history read and moderation dashboard read.
  Administrator-only accounts do not gain these powers; accounts may hold both roles.
- Timeouts and bans apply across the installation, using internal account identity, not
  display name or Discord nickname. They restrict participation, not sign-in or reading.
- Restricted accounts cannot create or edit posts, opinions or Discussion comments, publish
  official responses, or change reactions. Blocking edits prevents using existing content
  to continue disruptive posting. Existing contributions and reactions stay visible unless
  explicitly archived, including through the permanent-ban hide-all option below.
- Reading, sign-in/sign-out, following/unfollowing and notification management remain available.
- Accounts holding either community-manager or administrator cannot be timed out or banned.
  Omit those actions from their menus and reject direct API requests server-side, including
  combined deletion/restriction requests. Do not introduce a restricted-CM workflow or a role
  hierarchy. Ordinary contribution deletion remains available regardless of the author's roles.
- Granting a privileged role to an actively restricted account requires first lifting the
  restriction. Coordinate target role grants and restriction changes so concurrent requests
  cannot produce a banned/timed-out CM or administrator. This target eligibility invariant is
  separate from the moderator's request-scoped authorization; do not recheck the caller's role.
- Show affected users their own restriction and timeout end time beside participation controls.
  Do not expose moderator notes, actor identities, or user disciplinary history publicly.

### Delete an individual contribution

- The action label is **Delete opinion** or **Delete comment**. Menu help text explains that
  the contribution disappears from ordinary views but remains archived in the database and
  available for moderator inspection. Never physically delete its row or clear its body as
  part of moderation. Whole feedback posts retain their existing `archived_at` behavior;
  individual opinions/Discussion comments gain their own nullable `archived_at` timestamp.
  Selecting Delete applies it immediately, without a confirmation dialog.
- Delete only ordinary opinions and Discussion comments. Other contributions, the proposal,
  reactions, and official responses remain intact. Official-response deletion is outside this
  slice; the permanent-ban hide-all option is the sole new exception for archiving an
  official response. Ordinary corrections remain append-only.
- Exclude deleted contributions from ordinary feeds, own-opinion projections, direct links, totals,
  review counts and activity ordering. Filter before pagination. Direct links return the
  normal unavailable result. Only the explicitly authorized moderator inspection views below
  can reveal archived content; public endpoints remain unchanged even for CM callers.
  Retain tombstoned rows in creation-rate-limit counts: deletion must not replenish posting quota.
- An archived contribution cannot be edited; CMs can read it in the inspection view. Keep the
  one-opinion-per-member/post constraint: deleting an opinion does not grant another opinion
  slot. Show its author a private explanation instead of directing them to an invisible editor.
  They can still use Discussion unless restricted. Restoring deleted content is not included.
- Allow deletion and author restriction on locked posts. Archived posts remain unavailable
  for new content-context actions; existing user restrictions remain manageable from history
  and the user dashboard. Do not change the existing lock rule for official publication here.

### Show deleted content

- Provide an unchecked-by-default **Show deleted** checkbox in the CM review queue, feedback
  inspection view, and moderation workspace. In the queue, checking it includes archived
  feedback posts alongside active posts. In a feedback inspection view, it also includes
  archived opinions/Discussion comments in their owning space and chronological position.
- Label included content **Deleted** (archived), with deletion time and a link to the relevant
  moderation history. Inspect the retained body, author and surrounding context without making
  the content public again. An archived parent makes all its children private, even if a child
  has no individual archive timestamp. Existing archived posts are inspectable too.
- The Feedback table excludes archived feedback rows unless Show deleted is checked; apply
  this before pagination. Checking it includes those rows with titles and CM-only inspection.
  In event history, unchecked archived sources retain opaque references and
  **Unavailable feedback/contribution** placeholders.
  Historical action counts are unchanged by this display preference.
- All inspection reads use separate CM-authorized, uncached endpoints with an explicit
  include-archived flag. Filter before pagination; return moderator-visible counts separately
  from public participation totals. A URL flag alone never grants access. Public endpoints
  must not accept the flag as permission to expose archived content.
- Turning the checkbox off or changing accounts immediately clears archived content from
  client state and invalidates pending requests; late responses cannot reveal it again.
  Reauthorize every inspection request. Anonymous users, members, administrator-only accounts
  and revoked CMs cannot inspect archived content, including through copied inspection links.
- Inspection is read-only: it does not restore content, permit editing or participation, emit
  follower notifications, change review labels, or add moderation events. Manage user
  restrictions through the existing user menu; archived sources still reject content mutations.
- This explicitly replaces the existing prohibition on CM archive browsing when implemented.
  Retention means preserving the original database records, not copying bodies into the log.

### Timeouts, bans and reversals

- Offer timeout presets of 1, 3, 7 and 30 days, plus a custom whole number of days (1–365).
  No timeout duration is silently selected. Show the resulting end date before applying.
  A day means 24 hours; compute and store the expiry on the server in UTC and display locally.
- One active posting restriction per account: unrestricted, timeout until a timestamp, or ban.
  A ban has no expiry. Timeout expiry restores participation automatically without a scheduled
  job, manual cleanup or new moderation event.
- **Change timeout** replaces the expiry with now plus the chosen duration; it does not add
  days to the existing expiry. Show current and proposed expiry. **Ban** replaces a timeout.
  Do not silently downgrade a ban to a timeout: unban first, then apply a timeout if needed.
- **Remove timeout** and **Unban** clear the current matching restriction. Unbanning does not
  restore an earlier timeout. Expired timeouts display as unrestricted and offer no removal.
- Reversals preserve all historical actions and counts. An optional private note is available
  for applying, changing and lifting restrictions.

### Permanent ban with optional contribution hiding

- Permanent bans retain a confirmation dialog. Include an unchecked-by-default checkbox with
  the exact label **Also hide all user contributions on Opine**. Confirming without it bans
  further participation but leaves existing content visible. Cancelling changes nothing.
- With it checked, ban the account and archive all of its feedback posts, opinions, Discussion
  comments, reactions and any historical official responses across the installation. Include
  locked posts and already archived threads; do not skip content because it is not publicly
  listed. Already archived records remain unchanged and retain their original archive times.
- Archiving an authored feedback post also hides its whole thread, including other people's
  replies and official responses, through existing parent-archive rules. State this plainly in
  the confirmation. Contributions by other people on other posts remain unaffected.
- Retain all original rows, bodies, relationships and attribution in the database. Show deleted
  enables CM inspection of these archived records, including historical official responses and
  archived reactions in moderator-only participation details. Do not copy bodies into events.
- Remove hidden reactions from public counts and hidden official responses from response
  indicators, history, direct links and follower notifications/unread counts. Recompute the
  latest visible official response and comments-since-response baseline; if none remain, there
  is no response baseline. Keep notification rows stored. Do not notify followers of cleanup.
- Unbanning restores posting permission only; it does not restore any archived contribution.
  Fresh participation after unban is allowed by the existing post/opinion rules. A fresh reaction
  may replace that account's archived reaction through an explicit new reaction action; unban
  alone never reveals it. Treat an archived reaction as absent: explicitly choosing even the
  same stored kind reactivates the current reaction and records the change; clearing an already
  hidden reaction is a no-op that preserves its stored row. An archived opinion still consumes
  its original opinion slot.
- Apply ban and hide-all in one transaction. Failure rolls back both; return affected counts
  only after commit. For an already banned account, allow opening the same permanent-ban
  dialog to apply hide-all later, without counting or recording a second ban.
- The account's concurrent content writes must serialize with cleanup so no in-flight write
  can leave an unarchived contribution behind. Keep this as content-consistency coordination,
  not a general authorization/revocation framework. Test both execution orders explicitly.

## Moderator journeys and UI

### Contextual action

1. A CM opens the visible **…** button or right-clicks a contribution's moderation surface.
   Show Delete contribution, a timeout-duration submenu, Permanent ban, and applicable reversals.
   Omit restriction actions for CMs/admins. Display target identity and current restriction.
2. Provide an optional inline **Moderator note (private)** field in the action popover, maximum
   2,000 plain-text characters. Enter it before choosing the action if desired. A blank note
   is allowed; do not require a separate note or confirmation step. Guide moderators not to
   copy removed content or sensitive personal data.
3. Delete applies immediately. Selecting a timeout preset applies it immediately; a custom
   duration uses an inline number input and **Apply timeout** button, with no confirmation
   dialog. Show expiry previews beside the options. Offer explicit **Delete and timeout**
   variants using the same duration controls and one atomic request. No extra confirmation.
4. Permanent ban alone opens a confirmation dialog with identity, optional note, the hide-all
   checkbox above and an explicit **Permanently ban user** action. A content-context ban can
   also select deletion of that one contribution; hide-all includes it, without duplicate events.
   Neither deletion nor hiding all contributions is preselected. Cancellation changes nothing.
5. Remove timeout/Unban apply directly, with an optional inline note and no confirmation dialog.
   After any successful action, update visible content, counts and restriction state.

Display a stable CM-only account reference beside the display name in target dialogs and
user rows, with access to that account's history. Names are not unique; never identify a
moderation target by name alone. Do not expose email or provider credentials.

The same user menu appears on moderation-dashboard user rows and event-log target users,
including users whose offending contribution has been deleted. Offer Remove timeout/Unban
from both right-click and **…**, without needing to locate the original post. A user-only
action from these views has no new source feedback association.

Use the **…** button as the accessible, touch-capable primary entry point. Support Enter/Space,
arrow navigation, Escape, focus restoration, and keyboard context-menu invocation. Do not
replace native context menus on links, text inputs, or selected text. Keep generic menu/dialog
primitives free of auth and feedback dependencies. Reuse existing primitives where available.

Preserve popover/dialog selections and notes after validation/network failures. Disable duplicate
submissions while pending. Apply confirmed results before refreshing; failed refreshes must
not look like failed moderation. Never automatically retry a mutation. After an uncertain
response, refresh current state and recent history before offering another submission.
If the target changed while the menu/dialog was open, show the new state and require a fresh
action selection; do not overwrite a newer restriction or repeat an already-completed deletion.

### Moderation workspace

Add a CM-only **Moderation** destination with **Overview** and **Event log** views. Keep this
separate from the existing public-data feedback dashboard, which administrators can access.
Provide useful empty/loading/error states, bounded pagination and shareable filter URLs;
URLs carry identifiers and filters, never moderator notes.

**Overview:**

- Default to all-time history; offer last 7 days, last 30 days, and a bounded custom UTC range.
  Apply one range consistently to totals and both rankings, using event occurrence time.
- Feedback table: feedback title/link and moderation-action count, only rows with a non-zero
  count in the selected range. Default descending count with a stable identity tie-breaker.
  Selecting a count opens that feedback's filtered event log.
- User table: display name, total targeted moderation actions, timeout count, ban count and
  current restriction/end time. Default descending total; allow sorting by timeout or ban
  count, with a stable identity tie-breaker. Counts open the matching event history.
- Search users and filter current state (all, timed out, banned). Include currently restricted
  users even if their action counts are zero in the selected range, so old bans remain easy
  to reverse. Current state is always current, not the state at the range's end.
- These are operational counts, not a severity score or public reputation. Present reversals
  distinctly; historical action count alone should not suggest a user is still restricted.

**Event log:**

- Newest first with stable timestamp/ID ordering and pagination. Filter by action, moderator,
  target user, source feedback and date range. Show time, moderator, action, affected user,
  source feedback/contribution subject to Show deleted visibility, restriction transition/expiry,
  and private note.
- Paginate individual matching events; visually group adjacent matching rows from one
  intervention and indicate when a group continues across pages. Filters may show only part
  of an intervention; do not insert nonmatching events into filtered results or counts.
  Distinguish timeout changes, removal and bans; do not rewrite old events on reversal.
- Include existing lock, unlock and archive events alongside new moderation events. Exclude
  review-label changes, official publication, role administration and ordinary content edits.
  Include hide-all summaries and their grouped per-resource archival events.
  Existing events have no note or reliable target-user association; show absent data honestly.
- In event history, without Show deleted, archived sources use private opaque references and unavailable
  placeholders; do not fetch their titles, bodies or content links. With it checked, allow
  CM-only inspection as specified above. Feedback overview rows are excluded instead. Apply title privacy to drill-downs,
  filter labels and target-context reads. Moderator notes remain visible in either state.

## Counting contract

One successfully changed domain action equals one event and one moderation-action count.
Delete plus timeout therefore counts as **two actions**, grouped as one intervention.
The workspace shows compact counts without an explanatory paragraph. No-op requests, rejected requests and automatic
timeout expiry produce neither events nor counts.

For permanent-ban cleanup, each newly archived post, comment, reaction or official response
is one resource action; the ban transition is one additional action. Mark cleanup resource
events with the targeted user and their owning feedback, so counts/drill-downs remain useful.
A thread hidden only because its parent was archived does not create per-child events for
other authors. A hide-all summary records affected counts and groups the intervention; it
is not another counted action. Repeating cleanup with nothing left to hide adds no events.
Show the summary alongside the separate counts so one cleanup is not mistaken for many
independent incidents. Count each changed resource once even if two selected options cover it.

| Metric           | Definition                                                                                                                                                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Feedback actions | Lock/unlock/archive, contribution deletion, hide-all resource archival, and restrictions initiated from that feedback; count a restriction once, not once per affected post                                                                              |
| User actions     | Events explicitly targeting that account: contribution deletion, timeout applied/changed/removed, ban/unban; ordinary whole-post actions do not automatically discipline the post author; hide-all resource actions explicitly target the banned account |
| Timeout count    | New timeouts and explicit timeout changes; label/help text makes this inclusion clear; excludes removal and expiry                                                                                                                                       |
| Ban count        | Transitions into banned state; excludes repeated ban attempts and unbans                                                                                                                                                                                 |

Timeout and ban counts are subsets of total user actions, not additional values to add to it.
Dashboard actions target moderated users, not the moderator performing the action. Legacy
events must not be assigned inferred targets. Feedback and user totals need not match because
user-only restrictions lack a feedback source and ordinary whole-post actions lack a
disciplinary target. Hide-all resource actions use each affected resource’s owning feedback.

## Implementation boundaries

### Storage and events

- Add nullable `archived_at` to `feedback_comment`; reuse existing `feedback_post.archived_at`.
  Retain identity, body, type, related records and uniqueness constraints. Audit all read/count
  and write paths for archive visibility; moderation performs no physical content deletion.
  Add archive timestamps to reactions and official responses for ban cleanup, retaining their
  original rows and references. All public projections and shared counts honor these markers.
- Store current participation restriction in shared server infrastructure keyed by auth's internal
  user ID, with restriction kind, optional timeout expiry and a monotonically increasing state version. Keep a row after clearing restrictions for conflict detection.
  Missing rows mean unrestricted. Use constraints to reject invalid kind/expiry combinations.
- Extend the existing typed `event_log` vocabulary with contribution deletion and restriction
  apply/change/remove/ban/unban events, cleanup summary and reaction/response archival events;
  preserve existing whole-post event names and group cleanup resource events consistently.
- Store optional private moderator notes and typed target/source/group identifiers in the
  moderation event metadata. This uses the existing append-only log without a separate
  one-to-one detail table. Only private CM projections expose notes; no contribution-body
  snapshots or complete requests are stored. Shared participation state lives under
  `server/participation/` so auth role grants and feedback writes remain acyclic.
- Mutation, current restriction/archive state and typed events commit in the same transaction.
  Historical counts derive from events, not mutable current restriction rows. Preserve actor
  and target identity and human-versus-system attribution under retention.
- Include legacy moderation events without new metadata; do not reconstruct missing notes, targets
  or grouped interventions. Add indexes for actual time/user/post queries and verify query plans.

### Server and client ownership

- Keep moderation use cases and read projections in `layers/feedback/server/review/`, with
  browser contracts/validators in `shared/review/` and UI workflows in `app/review/`.
  Discussion owns deleted-contribution projection changes; subscriptions and analytics consume
  corrected shared counts. Export schema through the existing root aggregator.
- Add a narrow feedback-local participation eligibility helper in `server/common/` used by
  post/comment creation, edits, reaction changes and official publication. Do not make auth
  import feedback or implement a second login/account-ban system. Coordinate privileged-role
  grant eligibility through an intentional shared/root boundary used by both the administrator
  API and operator CLI, keeping auth/feedback imports acyclic; no direct-schema bypass.
- Proposed HTTP surface: a post/comment-scoped moderation POST for deletion and/or author
  restriction; a CM-only user restriction mutation endpoint; CM-only current-target context,
  a permanent-ban command accepting the explicit hide-all choice; event-list and dashboard
  GETs; and separate CM-only archived-inclusive list/detail/contribution
  inspection GETs. Final route names follow existing Nitro conventions.
- Resolve a comment's author server-side. Never trust a client-supplied author ID for a
  content-context action. User-only endpoints use a validated identity obtained through
  CM-only projections; avoid adding internal user IDs or disciplinary history to public feeds.
- Read and validate requests, resolve `getAccess(headers)`, enforce role and origin as appropriate,
  then invoke the use case. Public APIs expose only safe viewer capability/restriction information;
  moderator notes and histories stay in separately authorized projections. All private reads are
  uncached. Administrator-only and revoked-manager callers must be rejected.
- Check restrictions for every participation write; keep caller role authorization request-scoped.
  For hide-all, serialize the target's content writes and cleanup with consistent account-before-
  resource locking. Writers waiting behind cleanup must check participation eligibility before
  mutating; writers ahead of cleanup finish before its archive sweep. This prevents creation,
  editing or reaction upserts from escaping the sweep without rechecking the moderator's role.
- Validate that a restriction target holds neither privileged role, using the same target-state
  coordination as role grants. Failed target eligibility rejects a combined action entirely.
- Moderation mutations serialize changes to the target user's state, then source post/comment
  when applicable, consistently with existing actor-before-post locking. Serialize delete/edit
  and delete/archive races through existing resource locks. Cleanup acquires multiple resource
  locks in deterministic post-ID/resource-ID order. Use the restriction version as
  an expected-state token for moderation only; a stale action gets a conflict and fresh state.
  Do not add request receipts, retry infrastructure or versions to ordinary author edits.
- A combined deletion/restriction action either completes entirely or changes nothing. Validate
  target, current restriction and post availability inside its explicit transaction. Return the
  confirmed affected identities, deleted state, restriction and affected identities for immediate UI updates.
- Extend existing lock/unlock/archive controls/endpoints with the same optional note.
  Whole-post deletion/archiving also applies directly without a confirmation dialog. Repeating
  an unchanged action does not append a note-only event; standalone note editing is outside scope.

## Implementation TODOs

### 1. Contracts and canonical scope

- [x] Update requirements, journeys and the deferred-feature list for this bounded moderation scope.
- [x] Document deletion retention, opinion-slot behavior, restriction write coverage, expiry,
      privileged-target exclusion, confirmation-free deletion/timeouts, permanent-ban hide-all,
      note privacy and explicit CM archive inspection in owning documents.
- [x] Specify typed action requests/results, conflict/error responses, event types and counting rules.
- [x] Map every existing comment read/count/edit and participation-write entrypoint before editing.

### 2. Schema, mutation rules and enforcement

- [x] Add comment archive timestamp, current restriction and typed moderation-event metadata;
      generate/review migration without deleting existing content.
- [x] Implement contribution deletion, restriction apply/change/lift, and atomic combined actions.
- [x] Reject privileged restriction targets and enforce the role-grant eligibility invariant
      through administrator API and operator CLI, including concurrent changes.
- [x] Implement permanent-ban cleanup, archival markers, grouped events, affected counts and
      transaction rollback; update reaction/official-response/inbox projections and review baselines.
- [x] Append events and notes in the mutation transaction; support notes on whole-post actions.
- [x] Enforce restrictions across every listed participation write, including direct API calls.
- [x] Correct feeds, direct links, own-opinion eligibility, shared totals, queue counts and activity.
- [x] Expose safe current-viewer restrictions and CM-only target context; preserve role boundaries.

### 3. Convenient moderation interactions

- [x] Implement shared contextual menu behavior for contribution and moderator user-row surfaces.
- [x] Implement inline optional notes and immediate delete/timeout/reversal actions, timeout
      presets/custom days and combined selection, without confirmation dialogs.
- [x] Implement permanent-ban confirmation with the exact unchecked hide-all checkbox, clear
      thread-wide effects, stale-state recovery and confirmed-success handling.
- [x] Show private restricted-user guidance and deleted-own-opinion explanation.
- [ ] Add Show deleted checkboxes, clear archived labels and read-only inspection with keyboard
      access, pagination, account-change clearing and late-response protection.
- [ ] Add Storybook states and keyboard/touch/narrow-screen/light/dark coverage.

### 4. History and dashboard

- [ ] Build CM-only paginated event log, grouped interventions and filter/deep-link behavior.
- [x] Build snapshot-consistent overview totals, non-zero feedback ranking and user ranking.
- [x] Add count drill-downs, user search, active-restriction filters and inline reversal menus.
- [x] Preserve truthful legacy events and private notes; reveal archived sources only through
      explicit CM inspection and otherwise show unavailable placeholders.
- [ ] Verify query plans/indexes on representative larger data; avoid per-row requests.

### 5. Acceptance and regression tests

- [ ] Delete one opinion and one Discussion comment without removing neighboring content; verify
      all feeds, direct links, editor state, opinion eligibility, counts and pagination afterward.
- [ ] Delete/restrict on locked posts; reject new archived-source mutations. Preserve archive
      exclusions in all ordinary endpoints, including for CMs. Verify Show deleted is off by
      default and reveals retained posts, opinions and comments only through authorized inspection.
- [ ] Verify parent archive visibility, existing archived posts, checkbox-off/account-change
      clearing, late responses, role revocation, copied inspection links and forged flags.
      Ensure inspection does not enable edits, alter public counts, notify followers or restore content.
- [ ] Verify database bodies and related records survive both whole-post and individual archival.
- [ ] Verify timeout boundaries with a controlled clock, custom bounds, change/ban transitions,
      unban/un-timeout and persistence across session reload and application restart.
- [ ] Exercise every prohibited write for timed-out/banned users and allowed reading/follow/inbox
      behavior. Reject both CM and administrator targets through UI and direct APIs; test role
      grants racing restrictions and both content-write/cleanup execution orders.
- [ ] Reject anonymous/member/admin-only/revoked-CM moderation requests; prevent target spoofing,
      cross-post comment targeting, privileged-target restrictions, stale state overwrites and private
      metadata leaks. Disambiguate same-name accounts in UI tests.
- [ ] Race repeated deletions, concurrent restriction changes, edits and archive; verify atomic
      rollback of combined actions and event/state consistency with no duplicate no-op events.
- [ ] Verify exact fixture counts for combined actions, timeout changes/expiry, reversals,
      user-only actions, legacy events, archived sources and zero-count active restrictions.
      Verify grouped event filter/page boundaries and that deletion does not replenish quotas.
- [ ] Test permanent ban with checkbox unchecked/checked/cancelled, existing banned accounts,
      mixed authors, locked/archived threads, reactions and historical official responses. Verify
      original records survive, public/direct/inbox/count paths hide them, and unban restores none.
- [ ] Verify ban/cleanup rollback, repeat cleanup no-ops, grouping/counts, large-history query
      behavior, overlapping multi-user cleanups and no follower notifications or content snapshots
      in event metadata. Test same-kind reaction reactivation and clearing an archived reaction.
- [ ] Exercise right-click and **…**, keyboard-only immediate deletion/timeout and ban confirmation,
      ensuring deletion/timeouts never prompt for confirmation; verify focus after deletion,
      optional-note preservation, failed refresh and uncertain mutation recovery in browser tests.
- [x] Register coverage in existing coherent suites in `tests/suites.ts`; use disposable databases.
- [x] Run lint, format, typecheck, unit/integration/E2E, Storybook typecheck/UI, and migration checks
      per [verification](../../.agents/skills/opine-verify/SKILL.md). E2E supplies the production build.

### Local manual-review fixtures

- [x] Seed two banned fictional members (Avery with archived content, Casey with content retained),
      one timed-out member (Jordan), two archived posts and an archived comment with retained text.
- [x] Provide temporary restricted-account login links through the existing loopback demo helper.
- [x] Verify reseeding preserves edited content, lifted bans and the original timeout expiry.
- [x] Prepare a running local review entrypoint and concrete checks after automated validation.

### 6. Migration, release and closure

- [ ] Test upgrading existing data: all old comments visible, all users unrestricted, old moderation
      events readable without invented notes/targets, existing archived posts available only in
      explicit CM inspection, and existing opinion uniqueness preserved.
- [ ] Compare migration and application behavior with the actually live revision. Added tables
      alone may be compatible, but old code will ignore restrictions and deleted-comment state.
      Do not enable moderation with old writers/readers serving traffic; use the documented
      [maintenance procedure](../render.md#breaking-change-releases) if cutover requires it.
- [ ] Plan rollback so old code cannot expose tombstoned content or bypass existing restrictions;
      maintain traffic blocking until a version enforcing the new state is verified.
- [ ] Complete an independent implementation review and the applicable deployment verification.
- [ ] Update feedback/auth/event/UI guidance, feature entrypoints, retention and release evidence;
      update `docs/TODO.md`, then remove this temporary plan after implementation is complete.

## Design review

Completed a separate read-only design review on 2026-12-19 against current schema, event
storage, moderation, creation/editing and feed/count paths. Incorporated these findings:

- Apply consistent archive visibility across the entire moderation workspace, not only history.
  Updated following user direction: archived content is inspectable with Show deleted; ordinary
  views retain redaction. A follow-up consistency pass covered storage, UI, endpoints and tests.
- Preserve creation-rate-limit accounting for deleted contributions.
- Exclude all CM/administrator targets from restrictions, including the acting CM. Updated
  following user direction; remove the earlier restricted-privileged-user workflow.
- Apply deletion/timeouts without confirmation; retain permanent-ban confirmation with optional
  hide-all. A separate follow-up review checked cleanup scope, transaction races and event
  counts; its findings added deterministic multi-post locking and precise archived-reaction
  replacement/no-op semantics with regression TODOs.
- Define grouping at event pagination/filter boundaries without adding group-level pagination.
- Disambiguate equal display names with stable CM-only account references.

This review preceded implementation. The local checkpoint below records the implemented subset;
unchecked TODOs remain outstanding and do not imply release readiness.

## Explicitly outside this slice

Reports and appeals, automatic moderation, moderator role hierarchy, bulk user punishments,
Discord bans or role synchronization, IP/device bans, content restoration, public disciplinary
badges, standalone official-response deletion, general event-log access and external notifications.
Permanent-ban hide-all is included for one account; it is not bulk punishment of multiple users.
Do not treat the dashboard as evidence of misconduct without reading the underlying actions.

## Local implementation checkpoint — 2026-12-19

The first working slice implements archival and restrictions, atomic ban cleanup, staff-target
exclusion, participation enforcement, private notes/history, fixed all-time/7-day/30-day ranges,
count drill-downs, feedback/user rankings and reversal menus. A separate CM-only retained-content
inspector is available from the moderation workspace. The local seed includes two banned fictional
users, one seven-day timeout, two deleted posts and a deleted comment; reseeding never reapplies a
lifted restriction or extends the fixture timeout.

Implementation deliberately uses a shared restriction table with a version counter and typed
metadata on the existing event log. A restrictive target-user foreign key preserves account history.
The version guards moderator state changes; ordinary author edits keep their existing semantics.

Remaining after this review checkpoint: custom dates, moderator filters, intervention continuation
across filtered pages, direct archived-contribution links and Show
deleted entrypoints in the review queue. Broader moderation-menu visual/accessibility,
large-history query-plan and release verification remain on the checklist. The plan stays open.

Local verification: lint, formatting, full TypeScript checks, 65 unit tests, 105 isolated database
tests, migration history checks, Storybook typecheck and 58 component-browser tests pass. Database
coverage includes an existing-data upgrade, retained bodies/identities, rollback, protected-role
coordination, both concurrent posting/cleanup orders and seed idempotence. Independent backend,
visibility/UI and fixture review findings were addressed. Initial browser testing caught a confirmed
Discussion comment disappearing after failed follow-up reads; the fix preserves confirmed content
unless moderation or a 404 establishes deletion. The corrected suite passes all 79 browser journeys, including local demo and application/database
restart. The restart test now clears incidental authentication rate-limit buckets from prior rapid
loopback test traffic; production limits and saved content/session/cooldown assertions are unchanged.

The local Compose database received the additive migration and four new fixture posts without a
reset. Local readiness returns OK. Desktop and 375px workspace screenshots were inspected; the
narrow layout has no horizontal overflow. Hosted behavior and the remaining plan scope are unverified.

### Manual review for this checkpoint

Start with the temporary manager login printed by `pnpm db:seed --local`, then open
`http://localhost:3000/feedback/moderation`. The development app must also be running.

1. Review Avery (banned, content hidden), Casey (banned, content retained), and Jordan (timed out).
   Compare their action/timeout/ban counts and click a count to filter the event log.
2. Right-click a user row or use **…** to unban Casey or remove Jordan's timeout. Check that the
   current state changes while the historical counts and events remain.
3. Open **Feedback**, enable **Show deleted**, and use a row's **Inspect** action to read Avery's deleted posts and comment. Disable it again and
   confirm retained text disappears. Ordinary public links should still report deleted posts
   unavailable, even when signed in as Morgan.
4. Open ordinary feedback, right-click an opinion/comment or use **…**, add an optional private
   note via options, and delete or timeout its author. There should be no confirmation dialog;
   deleting one contribution should preserve neighboring contributions.
5. Try a permanent ban. Confirm that the hide-all checkbox starts unchecked and Cancel changes
   nothing. Try both retaining content and hiding it; unban afterward and verify hidden content
   remains hidden. Staff contributions allow deletion but have no timeout/ban options.
6. Use a separate browser profile with the printed Avery/Casey/Jordan login links to check the
   private restriction explanation and blocked contribution controls. Reading and following
   remain available; lifting a restriction should allow participation after refresh.

Local actions persist. Repeating the seed command creates fresh login links without restoring
lifted restrictions, extending the timeout, or replacing edited/deleted fixture content.

## Moderation workspace redesign — 2026-12-19

Requested: remove explanatory slogans and the descriptor after the action total; replace the
stacked sections with one active tab: Users, Feedback, Event log. Users is the default.
Use compact semantic tables with aligned numeric columns, readable headers, restrained status
labels and consistent row actions. Preserve optional notes, archive inspection and restriction
reversal behavior. Keep the existing app palette and avoid new dependencies or schema changes.

- Users: server-side literal name/account search, current restriction filter, sortable total,
  timeout and ban counts; bounded paging. Include active restrictions with zero selected-period
  events, preserving existing ranking semantics.
- Feedback: server-side title search over permitted titles, non-zero action rows, bounded paging,
  action-count drill-down to Event log. Show deleted remains explicit for archive titles/inspection.
- Event log: compact chronological table with action filter, targeted feedback/user drill-downs,
  actor, date, source and expandable private notes; bounded paging rather than an ever-growing list.
- Tabs use tablist/tab/tabpanel semantics, arrow/Home/End keyboard navigation and a visible focus
  state. The URL stores the active tab, applied filters, sorting, drill-downs and pagination.
  Only the active panel is rendered. Switching tabs or filters invalidates pending reads.
- Small screens scroll the table within its labelled container, without page-level overflow.
  Menus remain usable at the edges; private content clears when Show deleted is disabled or
  access changes. Confirmed mutation state remains distinct from failed refreshes.
- Cover server filter/sort/pagination behavior and browser tab/keyboard/search/status/drill-down/
  archive workflows. Inspect desktop and narrow layouts in light/dark palettes.

Design review: filtering must happen before pagination; filtering a page in the browser would
miss accounts and misrepresent results. Archived-title searching must obey Show deleted to avoid
revealing hidden titles through matches. Retain the existing CM authorization and separate
inspection endpoints; this redesign needs no new permissions, tables or migrations.

Implementation review: preserved confirmed restriction changes and their saved status when a
follow-up read fails. Sorting keeps headers mounted without moving focus after delayed responses;
count drill-downs focus the destination tab, and closing inspection restores its opener. Event
disclosures retain the full intervention reference so related cleanup actions remain identifiable.
The first browser run found an unban assertion matching the filter option and ambiguous select
labelling. The assertion now scopes the affected row; explicit labels name the filter controls.

The local review now starts on Users. Try name/account search, current-status filters and sorting
the numeric headers. Open a count to view its events, then switch to Feedback and enable Show
deleted to inspect retained content. Tables use bounded pages and sticky headers; long notes stay
collapsed until opened. Desktop light/dark and narrow screenshots were inspected, with no
page-level horizontal overflow.

Redesign verification: lint, formatting, application/test and Storybook typechecks pass, along
with 67 unit tests, 107 isolated database tests, 80 application browser journeys (including
demo login and restart), and 64 component browser checks. The browser command includes the
production build. Corrected browser failures and the delayed-sort focus regression pass on the
final rerun. Local Markdown links were checked. No schema or deployment changes were made.

Checkbox follow-up: the Feedback table now excludes deleted rows before pagination when Show
deleted is off, rather than returning unnamed placeholders. Regression checks cover both checkbox
states and page boundaries. Verification also exposed an existing event-order assertion without
an SQL ordering; that test now explicitly reads events chronologically.
The rerun passes lint, formatting, typecheck, production build, all 107 database tests and all
80 browser journeys, including checkbox toggling and restart.

## Shareable moderation views — implemented

Make the URL the source of truth for the three-tab workspace: active tab, applied user/feedback
searches, current restriction, count sort, common period/deleted visibility, event action and
post/account targets, and each table's current page. Tab changes retain the other tabs' filters.
Search typing stays a local draft until submitted. Each applied change pushes browser history;
reload, copied links and Back/Forward restore the same applied view. Omit defaults from generated
URLs, normalize malformed/duplicate values safely, and reset affected pagination on filter changes.

Use existing overview offsets and a single event cursor/direction.
Add reverse event cursor pagination so Previous works after opening a shared later-page link;
do not serialize a growing cursor stack or replay every preceding page. Event filtering precedes
both forward and reverse pagination. Stable timestamp/ID ordering and existing authorization,
archive privacy and bounded page sizes remain unchanged. No database migration or dependency.

Store target IDs, never target names, archived titles, moderator notes or unsaved moderation forms.
Resolve drill-down labels from authorized results, with a clear ID fallback when no events match.
Retained-content inspection remains on-demand ephemeral UI rather than a table filter.
Keep confirmed mutation status separate from refresh failures, and preserve focus without letting
late navigation/read responses overwrite a newer selection or steal focus. Switching off deleted
visibility clears retained inspection immediately. Invalid URL input must not produce server errors.

Acceptance: direct links for all three tabs; feedback/user count drill-down links; reload and
Back/Forward; searches, selects, sorting and pagination reflected in the URL; reverse event pages
from a fresh browser context; malformed/repeated parameters; rapid filter changes and stale reads;
CM-only access and archived-source privacy. Update domain/UI/entrypoint docs after verification.

Design review resolved: reverse queries fetch ascending, trim the sentinel, then reverse for
display; paging availability comes from returned cursors. Event pagination uses Latest/Earlier
events rather than a synthetic page ordinal. Invalid cursor/direction resets to latest. Invalid
or repeated scalar values normalize to safe defaults through history replacement; intentional
changes push only when different. Merge rapid actions against the latest intended state.
User search/status/sort resets user offset; feedback search resets feedback offset; event
action/target resets cursor/direction; period resets all; deleted visibility resets feedback/events
and closes inspection, including Back/Forward. Tab changes preserve filters and pagination.

Follow the existing page/container convention: a small browser-safe typed query parser/serializer,
route-owned applied state, local search drafts, explicit change events and request invalidation.
Document this as the standard app pattern. Avoid bespoke persistence stores, growing cursor stacks,
generic filter frameworks, or a broad rewrite of unrelated pages.

Implementation review resolved a combined-filter label issue: links containing both a user and
feedback target show both constraints. A Latest button recovers an empty/stale cursor without
requiring browser history. The standard page-state pattern is documented in [UI conventions](../ui.md#shareable-page-state).

URL-state verification passes lint, formatting, application/test and Storybook typechecks,
production build, 73 unit tests, 108 isolated database tests, 83 application browser journeys
(including restart) and 64 component checks. The first browser run exhausted the shared-loopback
session-check rate limit, causing three later accessibility failures. The new reload-heavy test
file now clears its incidental auth rate-limit state after running, following the existing restart
suite convention; all browser checks pass on the final rerun. Production limits are unchanged.
Local Markdown links were checked. No migration or deployment was performed.
