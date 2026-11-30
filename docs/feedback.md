# Feedback: schema and local use

The feedback layer provides public browsing, stable links, authenticated submission, typed contributions, discussion filters, reactions, author editing, and optional tags. The interface uses matte charcoal surfaces, gold accents, serif headings, and a centered responsive layout. Official responses and current status appear above the discussion. Members can follow outcomes and read an in-platform notification inbox; community managers have a review queue and whole-post lock/unlock and archive actions.

## Structured participation

Each new ordinary contribution requires an explicit choice of **Context or example**, **Different view**, **Suggestion**, or **Question**. The choice changes the composer prompt and appears as a label beside the saved contribution. Discussion filters select **All**, **Context**, **Different views**, **Suggestions**, **Questions**, or **Official responses** from one chronological discussion. Agree / Disagree remains secondary, with separate counts.

Existing comments retain their text, identity, timestamps, and versions. Migration `0003_contribution_types.sql` adds a nullable type without assigning a guessed classification. These comments display **Unspecified**, appear under All, and remain accessible through their direct links. Their authors can assign a type when editing.

The author proposal, current status, and latest official response remain visible regardless of the discussion filter. Community-maintained summaries, curated highlights, nested replies, and separate conversation threads remain deferred.

## Public links

Posts, comments, and official responses have stable, case-sensitive 12-character public IDs using URL-safe letters, digits, `_`, and `-`. Browser links and API resource paths use these IDs, for example `/feedback/R7m_kP2vQ9aB?comment=n4D8s_L2bX0q`. UUID resource paths are rejected. Resource lookups keep comments and responses scoped to their parent post and enforce the same visibility and authorization rules.

UUIDs remain the internal primary keys, foreign keys, event references, and pagination tie-breakers. API projections expose `publicId` alongside `id`; discussion and notification projections include the parent's public ID for link construction. Public IDs are generated from nine cryptographically random bytes, enforced by unique indexes and format constraints, and retried on creation collisions. They are identifiers, not access credentials.

Migration `0011_feedback_public_ids` assigns public IDs to existing records without changing their UUIDs or relationships. Stop the old application before applying this migration, then start the updated application; older versions cannot populate the new required columns. Creation supplies public IDs through the schema's application default; direct SQL inserts must supply them explicitly.

## Try it locally

With your existing Discord configuration and local PostgreSQL running:

```sh
pnpm db:migrate
pnpm dev
```

For populated discussions immediately, run `pnpm db:seed`. It adds three example posts with typed comments, official responses, reactions, and example followers. Repeated runs preserve existing content. Example people have no credentials or sessions; your own account remains separate. See [example data and reset commands](../README.md#example-data-and-starting-over) for starting over.

Visit <http://localhost:3000/feedback>. Sign in, select **Share feedback**, and choose **Submit feedback** when ready. Copy its link and open it in a private browser window to verify public access.

Forms keep their input in memory only. Reloading, leaving the page, cancelling an edit, or switching accounts may discard unsaved changes. There is no browser draft storage, restoration, or offline queue. Validation and network failures keep the current form text while it remains mounted. After an uncertain response, check the saved state before submitting again. Mutations do not retry automatically.

## Official responses and following

To use the team workflow, grant your existing internal user ID the independent community-manager role (see [Authentication](authentication.md) for finding the ID):

```sh
pnpm auth:role grant <user-id> community-manager
```

Administrator access alone does not grant this permission. Reload the application after changing roles. The **Review queue** opens oldest-first, defaults to New, and supports tag/status filters. **Needs follow-up** includes posts with ordinary comments newer than their latest official response, excluding comments whose authors currently hold the community-manager role. Posts without a response stay in initial review; this is a shared queue without assignment or per-manager read tracking.

Open a post, expand **Publish an official response**, and publish an explicit official response, optionally changing its status. A response alone does not acknowledge or change New: New means awaiting initial review. Every actual status change records its explanation, previous/new status, representative, and time. The latest response is featured; the explanation for the current status remains linked even after a later response leaves the status unchanged. Earlier responses remain in All and Official responses and have permanent links. Corrections use a new response; official records are not edited in place. Ordinary comments by managers remain ordinary contributions.

Members can follow or unfollow any non-archived post, including their own automatically followed posts. Each official response creates one inbox notification per current follower, including a combined status change; comments do not notify. The inbox supports unread filtering and marking a notification read, and links to the exact response. No email, push, or Discord delivery is included.

## Locking and archiving

Community managers can lock/unlock or archive a whole post from its manager controls. Administrator access alone does not grant these actions. `feedback_post.locked_at` and `archived_at` are nullable timestamps, separate from the feedback status.

A locked post remains readable and displays **Locked**. Until a CM unlocks it, the server rejects post and comment edits, new comments, reaction changes, official responses/status changes,, including attempts by privileged users. Following/unfollowing and reading notifications remain available. Locking does not change the feedback status or the author's edit marker.

Archiving sets `archived_at` and retains the post and related records. The post and all related content disappear from application reads, including public lists/search, CM review queues, direct post/comment/response links, discussion, outcome and reaction reads, inbox notifications and unread counts. Direct links return the usual unavailable/not-found result, including for CMs. Writes and following are rejected; official responses cannot publish or fan out notifications. Existing notification rows remain stored but hidden. There is no archive browser or unarchive UI.

Lock/unlock/archive actions do not notify followers. They append internal [application events](events.md), without creating content snapshots. Reports, individual contribution hiding, account suspension, moderation reasons/history UI, and appeals remain deferred.

## Tags

Tags are the sole topic classification. Posts have zero or more tags; status and comment contribution types remain separate. Categories and their correction/history endpoints have been removed.

Administrators can open **Tags** in the main navigation (`/feedback/tags`) to create, rename, disable, or re-enable tags. Community-manager access alone does not grant this permission. Names are trimmed, 1–40 characters, unique without regard to case, and cannot contain commas (the tag-filter separator). An optional plain-text icon (usually an emoji, up to 16 UTF-16 code units) accompanies the name. Icons are decorative; the name remains the accessible label. Renaming updates the label wherever the tag appears; concurrent management changes require reviewing the latest version before saving.

Migrations install the EQ: Legends Discord tag vocabulary: **🕹️ Gameplay**, **⚔️ Combat**, **🏹 Items**, **🗺️ Zones**, **🧙 Class Specific**, **👁️ Visuals**, **🔊 Audio**, **🎉 Events**, **💻 UI**, **🪄 Spells/Abilities**, **📜 Quests**, **👉 Other**, and **🛍️ Marketplace**. Existing feedback starts with no tags. Tags describe feedback topics; authors select zero or more on submission and can change the selection through **Edit feedback**. Selected tags appear as subdued chips beneath list-row titles and on the proposal. Public lists and CM review queues support selecting multiple tags alongside status. A post matches when it has any selected tag; no selection includes all posts, including untagged posts. Tag filtering happens before pagination and never duplicates posts that match several selected tags. List requests accept a single comma-separated `tags` query parameter containing names (`?tags=Gameplay,Combat`, or `?tags=Gameplay` for one tag), bounded to 100 names and normalized as a case-insensitive set. Tag names are already unique in the database, ignoring case. Filtering uses current names, including inactive tags; renaming a tag changes its filter URL. Unknown names match no posts. Omit the parameter for no tag restriction. Empty entries, repeated parameters, and the old `tagId`/`tagIds` parameters are rejected.

Disabled tags remain on existing posts but cannot be newly assigned. An author may keep or remove a disabled tag already attached to their post. Disabling and renaming do not mark the post as edited; changing its assignments does. There is no tag deletion action and no administrator override of author selections.

The post, tags, and initial author follow commit together. Post edits use one version and transaction for text and tags. Omitted `tagIds` preserves assignments on edit and means none on creation; explicit `[]` clears them. Tag IDs are normalized as a set, with a 100-ID request bound. This is a safety bound, not a required selection count.

Migration `0010_reserve_tag_filter_separator` enforces the comma restriction without rewriting data. Existing tags containing commas must be renamed before applying it; otherwise the migration fails and rolls back.

The vocabulary upgrade preserves existing tag IDs and post assignments, renames untouched Class-specific and $$$ defaults, and retains custom names and availability. If a target name already exists, the legacy name remains; new defaults never overwrite conflicting names or IDs. Icons are added only to defaults still bearing their original names. An omitted icon preserves it on edit; blank or null clears it.

Reset restores the thirteen initial tags. Example seeding adds tags only to newly inserted example posts and respects disabled tags; repeating it does not replenish tags removed from existing examples.

## Tables

Authentication remains in [the auth schema](../layers/auth/server/schema.ts). Feedback references the internal `auth_user.id`, never a Discord ID or email address. All feedback timestamps are `timestamptz(3)`; created timestamps default to now, and operations maintain update/edit timestamps explicitly.

| Table             | Columns                                                                                                                                                                                                                           | Constraints                                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `feedback_post`   | UUID `id`; text `author_id`; text `title`, `description`; nullable text `desired_improvement`; enum `status`; integer `version`, `workflow_version`; nullable `edited_at`, `locked_at`, `archived_at`; `created_at`, `updated_at` | Primary key `id`; required author foreign key with `ON DELETE RESTRICT`; text length/nonblank checks; status defaults to `new` |
| `feedback_follow` | UUID `post_id`; text `user_id`; `created_at`                                                                                                                                                                                      | Composite primary key `(post_id, user_id)`; foreign keys cascade on post/user deletion                                         |

Additional participation tables:

| Table               | Columns                                                                                                                     | Constraints                                                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `feedback_comment`  | UUID `id`, `post_id`; text `author_id`, `body`; nullable enum `type`; integer `version`; nullable `edited_at`; `created_at` | Author/post references restrict deletion; body required, at most 10,000 characters; positive version; type required on new submissions |
| `feedback_reaction` | UUID `post_id`; text `user_id`; enum `kind` (`agree`, `disagree`); `created_at`, `updated_at`                               | Composite primary key `(post_id, user_id)`; removable on post/user deletion                                                            |

Official workflow tables:

| Table                        | Columns and constraints                                                                                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `feedback_official_response` | UUID `id`, `post_id`; text `author_id`, `body`; nullable `previous_status`, `status`; `created_at`. Author/post deletion is restricted. Status fields are both NULL or contain an actual change. |
| `feedback_notification`      | UUID `id`, `response_id`; text `user_id`; nullable `read_at`; `created_at`. Unique `(user_id, response_id)`; recipient deletion cascades.                                                        |

Creating feedback inserts the post and the author's follow in one transaction. Publishing an official response, changing status and creating follower notifications also commit or roll back together. Follow changes and publication serialize on the post row so recipient membership has one defined ordering.

Post statuses are `new`, `reviewing`, `planned`, `delivered`, `not_planned`, and `answered`. The submission endpoint always chooses `new`; changing status requires an explicit community-manager response. Titles are limited to 200 characters, descriptions to 10,000, and suggested improvements to 5,000. Empty optional improvement text becomes NULL. Content is rendered as plain text, without executing markup.

Indexes support newest-first browsing, tag/status filtering, author lookup, and user follows. Pagination uses creation time plus ID to handle equal timestamps deterministically. Search currently uses literal case-insensitive substring matching across title and description; it has no dedicated full-text search index. Reassess search indexing with actual data volume rather than changing search semantics accidentally.

The tag tables extend this schema:

| Table               | Fields and constraints                                                                                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feedback_tag`      | UUID `id`; unique case-insensitive text `name`; nullable text `icon`; boolean `is_active`; positive integer `version`.                              |
| `feedback_post_tag` | Composite primary key `(post_id, tag_id)`; post deletion cascades assignments; referenced tag deletion is restricted. An index supports tag lookup. |

## Contribution retention

Deleting a user must not delete their contributions. Author foreign keys currently block physical deletion when posts, comments, official responses, or application events reference the user. Human event actors use restrictive deletion; deleting an account must not turn its events into system actions. Posts with comments also cannot be physically deleted. Removable reactions and follows are not retained if their account is eventually deleted. A future explicit anonymization/deletion workflow must decide how to retain attribution and handle personal data before the public pilot. There is no self-service deletion endpoint.

Public responses expose the author's current display name. They omit email, session data, provider identities, and privileged-role assignments. Administrator status does not make a contribution official.

## Discussion and reactions

Contributions are flat, public, chronological, and loaded in batches of 20 (maximum 50). Types are `context`, `different_view`, `suggestion`, and `question`. The server applies type filters before pagination; changing the filter starts a new page sequence. The page stores the selected filter in `?contribution=<type>` (`team` for official responses), so reload and browser navigation preserve it. Comment links use `/feedback/<post-id>?comment=<comment-id>`; the independent `comment` parameter resolves a linked comment even outside the loaded page or selected type filter. The app scrolls to the resolved entry; no URL fragment is needed. An entry outside the current page or filter is shown separately with an explanation, without changing the filter. Plain text is escaped; HTTP/HTTPS URLs become links without permitting active markup.

Each signed-in member may select Agree or Disagree, change their choice, or select it again to remove it. Authors may react to their own posts. Counts remain separate, with no score, ranking, visibility, or reputation effect. Neither choice implies following a post. An optional “Add a comment” action focuses the normal comment form; reactions and comments remain independent.

## Editing and failed requests

Authors may edit their own post text, tag selections, and ordinary comments. Post status is excluded. A text, tag-selection, or contribution-type change increments `version` and sets `edited_at`; an unchanged save does neither. Authors may change their contribution type. Omitting type from a comment edit preserves the existing classification, including NULL on legacy comments; explicitly clearing it is rejected. There are no original-content copies or revision tables. Existing reactions and comments remain attached after edits.

Edit requests include the loaded version. A mismatch returns 409 and preserves the text in the open form. The interface requires loading and reviewing the latest saved content before retrying an edit against its new version. Official-response forms also retain their mounted workflow version until a confirmed save or explicit review; changing the workflow in another form can therefore require review.

Feedback writes have no idempotency keys or receipt table. The browser sends each mutation once and does not automatically retry it. If the response is lost, the form retains its text and asks the user to check the saved content before submitting again. A post retry during its cooldown returns 429; a later retry can create another post. A repeated comment creation can create another comment. Retrying a committed versioned edit or official publication returns 409 until the user reviews the current version. Reactions, follows and read markers simply set the requested state; repeating the same state is harmless, while a later request for a different state applies that change.

Every comment create request must include a valid contribution type. Historical unclassified comments remain stored. Omitting type on edit or omitting tag IDs preserves the existing value.

Official updates use `workflow_version`, independent of author text `version`. Conflicting changes return 409 before overwriting the current workflow. Community-manager authorization is checked once at the HTTP boundary after parsing. An authorized request may finish after revocation; subsequent requests must authorize again.

## Persistence and concurrency

Use cases coordinate capability-owned persistence functions by passing one transaction explicitly. Post creation includes its author follow; official publication includes the post workflow update and follower notifications. Business mutations append their [event metadata](events.md) in that same transaction. See [capability ownership and transaction boundaries](architecture.md#operations-spanning-capabilities) for code locations.

Creation inserts the post, tags, and author follow atomically. Selected tag rows are locked while validating assignments. An actor row lock serializes creation-limit checks and inserts. Failed writes roll back their content and do not consume an allowance. Migration `0006_remove_write_receipts.sql` drops only obsolete receipt records, preserving posts, comments and their timestamps.

Official publication locks the post and atomically writes the immutable response, optional status delta and follower notifications. An unchanged status stores no delta. Follow changes take the same post lock. Author edits use an independent version. Lock/unlock/archive decisions and content writes serialize on the post row; writers check the current locked/archived state under that lock. Following checks archive state but is allowed while locked. The HTTP boundary requires community-manager access; administrator alone is insufficient. Actor creation locks use `FOR NO KEY UPDATE`, allowing notification foreign keys to reference other active members. Role revocation is not coordinated with these locks.

Outcome reads use one repeatable-read snapshot for status/version, featured response, and status explanation. Discussion reads use one snapshot for comments and official responses so a concurrent insert cannot be skipped between source reads. Each source is bounded before merging. Reaction totals and the viewer's selection come from one query. Inbox entries and the unread count share one repeatable-read snapshot. Public post reads also keep text and tags coherent. Responses explicitly select public fields.

Post lists sort by `(created_at DESC, id DESC)`; comments and discussion sort ascending. Filters apply before pagination, and each list reads an extra row to determine whether another page exists. Millisecond timestamp precision matches JavaScript cursor serialization. Publication timestamps are assigned after locking the post, strictly later than prior responses and comments. Comments waiting for publication receive a timestamp after that response, preserving chronology and follow-up eligibility. Notifications inherit the publication timestamp; ordinary comments never notify.

## Posting limits

Each member can create one post per `FEEDBACK_POST_WINDOW_SECONDS` (default 60). The most recent stored post determines the cooldown, so it survives service restarts and works across application instances. Concurrent creations by one author are serialized. Failed validation or a rolled-back insert does not consume the cooldown.

Comment and official-response limits count their existing rows within `FEEDBACK_PARTICIPATION_WINDOW_SECONDS` (default 60): `FEEDBACK_COMMENT_MAX=10` and `FEEDBACK_RESPONSE_MAX=20`. Edits, reactions and follows have no separate per-operation quota or request-history state. All settings accept integers from 1 to 86400.

Limits return 429 with `Retry-After`. Authentication and origin checks apply before submission. Request validation returns 400 with field errors; unauthenticated writes return 401 and invalid-origin writes 403.

## Verification

See [Testing](testing.md) for commands, coverage, migration checks, and the dedicated database/application restart scenario. Database tests always use disposable suite databases.
