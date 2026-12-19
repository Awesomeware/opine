# Convenient moderation and moderation history

Status: proposed implementation plan; no application behavior is implemented by this document.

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
  to continue disruptive posting. Existing contributions and reactions are not removed.
- Reading, sign-in/sign-out, following/unfollowing and notification management remain available.
  Restrictions do not revoke privileged roles or block administrative/moderation work.
  There is no privileged exemption for publishing content; a restricted CM can still manage
  moderation and another CM can lift the restriction. Role revocation remains a separate
  administrator responsibility.
- Reject all self-targeted restriction changes, including self-unban, timeout removal or
  shortening. Deleting one's own contribution remains allowed. Other privileged accounts can
  be targeted; show their roles
  in the dialog so the moderator understands the target. No new role hierarchy is introduced.
- Show affected users their own restriction and timeout end time beside participation controls.
  Do not expose moderator notes, actor identities, or user disciplinary history publicly.

### Delete an individual contribution

- The action label is **Delete opinion** or **Delete comment**. The confirmation explains that
  the contribution disappears from ordinary views but remains archived in the database and
  available for moderator inspection. Never physically delete its row or clear its body as
  part of moderation. Whole feedback posts retain their existing `archived_at` behavior;
  individual opinions/Discussion comments gain their own nullable `archived_at` timestamp.
- Delete only ordinary opinions and Discussion comments. Other contributions, the proposal,
  reactions, and official responses remain intact. Official-response deletion is outside this
  slice; its append-only correction model remains unchanged.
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
- From history or dashboard rows, checking Show deleted reveals archived source titles and
  links to CM-only inspection, including the targeted archived contribution. Without the
  checkbox, retain opaque references and **Unavailable feedback/contribution** placeholders.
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

## Moderator journeys and UI

### Contextual action

1. A CM opens the visible **…** button on an opinion/Discussion comment or right-clicks its
   moderation surface. Both open the same menu: Delete contribution, Timeout user, Ban user,
   and the applicable restriction reversal. Display the target user's current restriction.
2. The selected action opens one compact dialog with the author, source feedback, and selected
   actions. Allow **delete plus timeout** or **delete plus ban** in the same submission.
   Timeout and ban are mutually exclusive. Neither deletion nor restriction is implied by
   the other, and no unrelated destructive option is preselected.
3. Offer an optional plain-text **Moderator note (private)**, maximum 2,000 characters, with
   guidance to explain the action without copying removed content or sensitive personal data.
   A blank note is allowed; do not make a reason taxonomy or repeated confirmation mandatory.
4. One explicit action-labelled confirmation applies the selected changes atomically. Show
   deletion and restriction consequences and use stronger emphasis for an indefinite ban.
   Cancel changes nothing. After success, update visible content, counts and restriction state.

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

Preserve dialog selections and notes after validation/network failures. Disable duplicate
submissions while pending. Apply confirmed results before refreshing; failed refreshes must
not look like failed moderation. Never automatically retry a mutation. After an uncertain
response, refresh current state and recent history before offering another submission.
If the target changed while the dialog was open, show the new state and require explicit
review; do not overwrite a newer restriction or repeat an already-completed deletion.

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
  Existing events have no note or reliable target-user association; show absent data honestly.
- Without Show deleted, archived sources use private opaque references and unavailable
  placeholders; do not fetch their titles, bodies or content links. With it checked, allow
  CM-only inspection as specified above. Apply this consistently to overview rows, drill-downs,
  filter labels and target-context reads. Moderator notes remain visible in either state.

## Counting contract

One successfully changed domain action equals one event and one moderation-action count.
Delete plus timeout therefore counts as **two actions**, grouped as one intervention. Keep
that explanation visible in the dashboard. No-op requests, rejected requests and automatic
timeout expiry produce neither events nor counts.

| Metric           | Definition                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Feedback actions | Lock/unlock/archive, contribution deletion, and restriction actions explicitly initiated from that feedback; never multiply one user restriction across all their posts         |
| User actions     | Events explicitly targeting that account: contribution deletion, timeout applied/changed/removed, ban/unban; whole-post actions do not automatically discipline the post author |
| Timeout count    | New timeouts and explicit timeout changes; label/help text makes this inclusion clear; excludes removal and expiry                                                              |
| Ban count        | Transitions into banned state; excludes repeated ban attempts and unbans                                                                                                        |

Timeout and ban counts are subsets of total user actions, not additional values to add to it.
Dashboard actions target moderated users, not the moderator performing the action. Legacy
events must not be assigned inferred targets. Feedback and user totals need not match because
user-only actions lack a feedback source and whole-post actions lack a disciplinary target.

## Implementation boundaries

### Storage and events

- Add nullable `archived_at` to `feedback_comment`; reuse existing `feedback_post.archived_at`.
  Retain identity, body, type, related records and uniqueness constraints. Audit all read/count
  and write paths for archive visibility; moderation performs no physical content deletion.
- Store current participation restriction in a feedback-owned table keyed by auth's internal
  user ID, with restriction kind, optional timeout expiry, changed timestamp and a pointer
  to the last restriction event. Keep a row after clearing restrictions for conflict detection.
  Missing rows mean unrestricted. Use constraints to reject invalid kind/expiry combinations.
- Extend the existing typed `event_log` vocabulary with contribution deletion and restriction
  apply/change/remove/ban/unban events; preserve the existing whole-post event names.
- Add a feedback-owned one-to-one moderation detail record keyed by event ID for private note,
  optional targeted user, optional source post/comment IDs, and a grouping ID for combined
  actions. Store restriction before/after facts as typed event metadata. Notes are deliberate
  moderator-authored records, not copied contribution bodies or arbitrary request snapshots.
  This extends [event policy](../events.md); do not silently add free text to general event JSON.
- Mutation, current restriction/tombstone, typed event and private detail commit in the same
  transaction. Historical counts derive from events, not mutable current restriction rows.
  Preserve actor/target identity references and human-versus-system attribution under retention.
- Join legacy moderation events without detail rows; do not reconstruct missing notes, targets
  or grouped interventions. Add indexes for actual time/user/post queries and verify query plans.

### Server and client ownership

- Keep moderation use cases and read projections in `layers/feedback/server/review/`, with
  browser contracts/validators in `shared/review/` and UI workflows in `app/review/`.
  Discussion owns deleted-contribution projection changes; subscriptions and analytics consume
  corrected shared counts. Export schema through the existing root aggregator.
- Add a narrow feedback-local participation eligibility helper in `server/common/` used by
  post/comment creation, edits, reaction changes and official publication. Do not make auth
  import feedback or implement a second login/account-ban system.
- Proposed HTTP surface: a post/comment-scoped moderation POST for deletion and/or author
  restriction; a CM-only user restriction mutation endpoint; CM-only current-target context,
  event-list and dashboard GETs; and separate CM-only archived-inclusive list/detail/contribution
  inspection GETs. Final route names follow existing Nitro conventions.
- Resolve a comment's author server-side. Never trust a client-supplied author ID for a
  content-context action. User-only endpoints use a validated identity obtained through
  CM-only projections; avoid adding internal user IDs or disciplinary history to public feeds.
- Read and validate requests, resolve `getAccess(headers)`, enforce role and origin as appropriate,
  then invoke the use case. Public APIs expose only safe viewer capability/restriction information;
  moderator notes and histories stay in separately authorized projections. All private reads are
  uncached. Administrator-only and revoked-manager callers must be rejected.
- Restrictions are checked anew for each participation request, after authentication. Preserve
  request-scoped authorization: an already-authorized in-flight contribution may finish after a
  restriction is applied; later requests must fail. Do not add revocation locks or role rechecks.
- Moderation mutations serialize changes to the target user's state, then source post/comment
  when applicable, consistently with existing actor-before-post locking. Serialize delete/edit
  and delete/archive races through existing resource locks. Use the last restriction event as
  an expected-state token for moderation only; a stale action gets a conflict and fresh state.
  Do not add request receipts, retry infrastructure or versions to ordinary author edits.
- A combined deletion/restriction action either completes entirely or changes nothing. Validate
  target, current restriction and post availability inside its explicit transaction. Return the
  confirmed affected identities, deleted state, restriction and event IDs for immediate UI updates.
- Extend existing lock/unlock/archive dialogs/endpoints with the same optional note. Repeating
  an unchanged action does not append a note-only event; standalone note editing is outside scope.

## Implementation TODOs

### 1. Contracts and canonical scope

- [ ] Update requirements, journeys and the deferred-feature list for this bounded moderation scope.
- [ ] Document deletion retention, opinion-slot behavior, restriction write coverage, expiry,
      privileged-user behavior, note privacy and explicit CM archive inspection in owning documents.
- [ ] Specify typed action requests/results, conflict/error responses, event types and counting rules.
- [ ] Map every existing comment read/count/edit and participation-write entrypoint before editing.

### 2. Schema, mutation rules and enforcement

- [ ] Add comment archive timestamp, current restriction and private event-detail schema;
      generate/review migration without deleting existing content.
- [ ] Implement contribution deletion, restriction apply/change/lift, and atomic combined actions.
- [ ] Append events and notes in the mutation transaction; support notes on whole-post actions.
- [ ] Enforce restrictions across every listed participation write, including direct API calls.
- [ ] Correct feeds, direct links, own-opinion eligibility, shared totals, queue counts and activity.
- [ ] Expose safe current-viewer restrictions and CM-only target context; preserve role boundaries.

### 3. Convenient moderation interactions

- [ ] Implement shared contextual menu behavior for contribution and moderator user-row surfaces.
- [ ] Implement one dialog with optional note, combined selection, timeout presets/custom days,
      explicit confirmation, stale-state recovery and confirmed-success handling.
- [ ] Show private restricted-user guidance and deleted-own-opinion explanation.
- [ ] Add Show deleted checkboxes, clear archived labels and read-only inspection with keyboard
      access, pagination, account-change clearing and late-response protection.
- [ ] Add Storybook states and keyboard/touch/narrow-screen/light/dark coverage.

### 4. History and dashboard

- [ ] Build CM-only paginated event log, grouped interventions and filter/deep-link behavior.
- [ ] Build snapshot-consistent overview totals, non-zero feedback ranking and user ranking.
- [ ] Add count drill-downs, user search, active-restriction filters and inline reversal menus.
- [ ] Preserve truthful legacy events and private notes; reveal archived sources only through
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
      behavior, including privileged accounts. Check the documented in-flight request boundary.
- [ ] Reject anonymous/member/admin-only/revoked-CM moderation requests; prevent target spoofing,
      cross-post comment targeting, self-restriction changes, stale state overwrites and private
      metadata leaks. Disambiguate same-name accounts in UI tests.
- [ ] Race repeated deletions, concurrent restriction changes, edits and archive; verify atomic
      rollback of combined actions and event/detail consistency with no duplicate no-op events.
- [ ] Verify exact fixture counts for combined actions, timeout changes/expiry, reversals,
      user-only actions, legacy events, archived sources and zero-count active restrictions.
      Verify grouped event filter/page boundaries and that deletion does not replenish quotas.
- [ ] Exercise right-click and **…**, keyboard-only confirmation/reversal, focus after deletion,
      optional-note preservation, failed refresh and uncertain mutation recovery in browser tests.
- [ ] Register coverage in existing coherent suites in `tests/suites.ts`; use disposable databases.
- [ ] Run lint, format, typecheck, unit/integration/E2E, Storybook typecheck/UI, and migration checks
      per [verification](../../.agents/skills/opine-verify/SKILL.md). E2E supplies the production build.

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
- Prohibit all self-targeted restriction changes, including self-reversal.
- Define grouping at event pagination/filter boundaries without adding group-level pagination.
- Disambiguate equal display names with stable CM-only account references.

No application behavior or implementation tests have been executed for this plan. Product
defaults remain proposed; implementation review and acceptance tests are still TODOs above.

## Explicitly outside this slice

Reports and appeals, automatic moderation, moderator role hierarchy, bulk user punishments,
Discord bans or role synchronization, IP/device bans, content restoration, public disciplinary
badges, official-response deletion, general event-log access and external notifications.
Do not treat the dashboard as evidence of misconduct without reading the underlying actions.
