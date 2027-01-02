# Feedback: schema and local use

The feedback layer provides public browsing, stable links, authenticated submission, typed contributions, discussion filters, reactions, author editing, and required topic/intent classification with optional contextual details. The interface follows the [visual direction](design/README.md), with a centered responsive layout. Official responses appear above the discussion. Members can follow outcomes and read an in-platform notification inbox; community managers have a review queue and whole-post lock/unlock and archive actions.

## Structured participation

Opinions and Discussion are separate views. Opinions is the default, with all four types interleaved chronologically. Readers see all opinion types together, without controls for excluding individual types. Each non-author member may publish one opinion per post across all types, and edit that opinion. The post author cannot opine on their own post; they can edit the proposal and join Discussion. Opinion choices are **Same experience**, **Context or example**, **Different view** and **Suggestion**, with explicit selection and type-specific guidance. Questions and ongoing exchanges belong in Discussion, which has no opinion-type selector and permits multiple comments from any member subject to rate limits. Privileged members follow the same ordinary participation rules.

The proposal and Official responses section stay visible independently of the community view. Official responses never appear in the opinion list. Feedback list cards show four compact icon-and-number counts: opinions, Discussion comments, Agree (thumbs up), and Disagree (thumbs down). Official responses are excluded from both contribution counts. These totals do not affect list ordering. Agree / Disagree remains secondary, with separate counts. Nested replies, community summaries and curated highlights remain deferred.

Migration `0018_opinions_and_discussion.sql` requires an explicit reset of prototype comments before applying the new model; see [the cutover procedure](migrations.md#opinions-and-discussion-prototype-cutover). There is no inferred classification or conversion of existing contributions. Historical migrations remain intact.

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

For populated discussions immediately, run `pnpm db:seed`. It adds seven example posts about abilities, levelling balance, dungeon pacing and drops, with typed comments, official responses, reactions, and example followers. Repeated runs preserve existing content. Example people have no credentials or sessions; your own account remains separate. See [example data and reset commands](../README.md#example-data-and-starting-over) for starting over.

Visit <http://localhost:3000/feedback>. Sign in, select **Share feedback**, and choose **Submit feedback** when ready. Copy its link and open it in a private browser window to verify public access.

Forms keep their input in memory only. Reloading, leaving the page, cancelling an edit, or switching accounts may discard unsaved changes. There is no browser draft storage, restoration, or offline queue. Validation and network failures keep the current form text while it remains mounted. After an uncertain response, check the saved state before submitting again. Mutations do not retry automatically.

## Official responses and following

To use the team workflow, grant your existing internal user ID the independent community-manager role (see [Authentication](authentication.md) for finding the ID):

```sh
pnpm auth:role grant <user-id> community-manager
```

Administrator access alone does not grant this permission. Reload the application after changing roles. The **Review queue** defaults to **All** and oldest-first ordering. It supports text search, topics, intents and **All**, **Unlabelled**, **Needs action**, and **Resolved** views, with oldest-first, newest-activity, and most-comments sorting. Managers can set or clear labels individually or for selected posts in bulk. This is a shared queue without assignment or per-manager read tracking.

Internal labels are optional: `needs_action`, `resolved`, or no label (`null`). New feedback is unlabelled. Only an explicit manager action changes a label. Opening a post, adding a comment, and publishing an official response leave it unchanged. Managers can label a post without loading its discussion; the action makes no claim that its contributions were read or handled. There is no review checkpoint or mandatory acknowledgement workflow.

The manager-only `commentsSinceResponse` count reports ordinary member comments after the latest official response, excluding comments by authors who currently hold the community-manager role. It is informational and never changes the label. Before any official response the count is `null`, because there is no response baseline; this is distinct from zero new comments. Publishing a response establishes a new baseline. A later member comment increases the count without reopening or otherwise relabelling a post. **Most comments** sorts this count descending, with posts without a response baseline last. **Newest activity** uses the latest post update, comment creation, or official response. **Oldest first** uses post creation time; all queue sorts use the post UUID to break ties.

Public posts have no workflow status. An **Official response** indicator appears when any explicit official response exists and links to the latest one. It communicates neither resolution nor a delivery commitment. Open a post and expand **Publish an official response** to communicate acknowledgements, decisions or outcomes in text. Publishing does not change the internal label. All responses appear in the independent paginated Official responses section after management tools and directly above Community feedback, with permanent links. Corrections use a new response; official records are not edited in place. Ordinary manager comments remain ordinary contributions.

Internal review state lives in `feedback_review`. Only manager-authorized endpoints return it. Public endpoints explicitly select public fields, even when called by a manager: they never serialize internal labels or manager queue data, including comments-since-response counts. Anonymous visitors, members, administrators without the manager role, and revoked managers cannot read or change internal review data. Public capability flags are permissions, not review state. UI hiding is not an authorization boundary.

Members can follow or unfollow any non-archived post, including their own automatically followed posts. Each official response creates one inbox notification per current follower. Ordinary comments and internal review actions do not notify. The inbox supports unread filtering and marking a notification read, and links to the exact response. No email, push, or Discord delivery is included.

## Locking and archiving

Community managers can lock/unlock or archive a whole post from its manager controls. Administrator access alone does not grant these actions. `feedback_post.locked_at` and `archived_at` are nullable timestamps, separate from internal review tracking.

A locked post remains readable and displays **Locked**. Until a CM unlocks it, the server rejects post and comment edits, new comments, reaction changes, official responses, including attempts by privileged users. Following/unfollowing and reading notifications remain available. Locking does not change internal review state or the author's edit marker. Internal review actions remain available while locked.

Archiving sets `archived_at` and retains the post and related records. The post and all related content disappear from ordinary application reads, including public lists/search, CM review queues, direct post/comment/response links, discussion, outcome and reaction reads, inbox notifications and unread counts. Direct links return the usual unavailable/not-found result, including for CMs. Writes and following are rejected; official responses cannot publish or fan out notifications. Existing notification rows remain stored but hidden. CM-only inspection may include archived content through an explicit Show deleted checkbox; there is no unarchive UI.

Lock/unlock/archive actions do not notify followers. They append internal [application events](events.md), without creating content snapshots. Reports, appeals and restoration remain deferred. Individual moderation is described below.

## Individual moderation and posting restrictions

CMs can use **…** or right-click on an opinion/Discussion comment to delete it, time out its
author, or permanently ban its author. Deletion and timeout choices apply without a confirmation
dialog. An optional private note can be entered before applying an action. A permanent ban has
an explicit confirmation with **Also hide all user contributions on Opine**, unchecked by default.
Accounts holding either CM or administrator roles cannot be timed out or banned; their ordinary
contributions remain eligible for individual moderation. Administrator-only accounts cannot
moderate. Restriction state is checked server-side, independently of visible controls.

Deleted contributions retain their original rows and text with `archived_at`. Ordinary feeds,
direct links, own-opinion projections, counts and review activity exclude them. A deleted opinion
still consumes its author's one-opinion slot, with a private explanation instead of an editor.
Archived rows still count toward posting limits. Individual deletion does not hide neighboring
contributions or change review labels. It remains available on locked posts.

Timeouts last a selected whole number of 24-hour days (1–365), with 1/3/7/30-day shortcuts.
Expiry is stored in UTC and takes effect without a job; changing a timeout replaces the expiry.
Bans do not expire. Restrictions block post/comment creation and editing, reactions and official
publication; reading, following and notification management remain available. Unban and Remove
timeout clear the matching current restriction without erasing history or restoring content.
Granting a privileged role to an actively restricted account requires lifting the restriction
first. Role grants and moderation coordinate target state; caller authorization stays request-scoped.

Ban with hide-all archives the target's posts, opinions, Discussion comments, reactions and
historical official responses in one transaction. Archiving an authored post also hides its
whole thread, including others' replies, through normal parent visibility. All rows remain stored.
Hidden official responses disappear from indicators, history and inbox counts; the latest visible
response becomes the review baseline, or no baseline if none remain. Cleanup does not notify
followers. Explicit new reactions after unban can replace an archived reaction; unban alone cannot.

The CM-only **Moderation** workspace has three tabs: **Users** (default), **Feedback** and
**Event log**. Only the active panel is shown. Compact tables provide action counts, current
restrictions, private history and row menus. User search matches literal name/account text;
status filters use current effective restrictions, and Actions/Timeouts/Bans headers select
count-descending order with a stable account-ID tie-breaker. Feedback search matches permitted
titles. Deleted feedback rows are excluded unless **Show deleted** is checked. Filters apply
before pagination. Event log offers action filtering and count drill-downs;
private notes expand within a row. Each table has bounded pages. Applied filters, active tab,
sorting, drill-down target IDs and pagination are URL-backed, so copied links, reload and browser
Back/Forward restore the same view. Switching tabs preserves their filters. Searches enter the
URL on submission; unsaved drafts and open inspections remain local. Event links carry a cursor
and direction rather than a cursor history; Previous works from a freshly opened later-page link.
Labels are resolved from authorized results, never copied into drill-down query arguments.

Read-only retained-content inspection opens on demand from Feedback. **Show deleted** is off by default;
turning it on reveals retained content through separate authorized endpoints, never public APIs.
Account changes or switching it off invalidate pending reads and clear archived content. A parent
archive keeps all children private. Inspection changes no content, labels or notifications.

Each changed resource or restriction produces a typed event, grouped by intervention. Hide-all
summaries are not additional counted actions, and already-archived rows/no-op requests are not
counted again. Timeout changes count toward timeout totals; automatic expiry does not. Reversals
remain visible as separate actions. Counts describe moderation operations, not severity or a user
reputation score. Notes are private and excluded from public responses. Remaining workspace filters
and inspection entrypoints remain tracked in the [implementation plan](plans/moderation-tools.md).

## Topics and intent

Each post has one required primary topic and intent, and optional contextual details. Title and description remain central. General game feedback and Share an experience are valid explicit choices, never preselected defaults. Intent choices are Adjust something, Suggest something new, Something seems broken, Share an experience, Ask a question, and Praise or preserve something. They are independent of comment contribution types, reactions and private review state.

The selected [game package](community.md#game-package) owns topics and their fields.
`eqlegends` supplies seventeen topics across Character and combat, World and
activities, Game experience, and Studio and services. The same browser-safe code
supplies labels, icons, groups, controls, validation and analytics mappings. Topics
are not administered in the UI or stored in a catalog table. Each topic defines
its fields directly, with no template identifier or version.

Fields define bounded text, up to five free-text names, or catalog choices with a single/multiple mode and selection limit. Every writable
user-authored field has a control; only validated frontend machinery such as the
configured game ID is exempt. All contextual fields are optional. EQL classes, zones and progression systems use the [curated option catalog](eqlegends-data.md) through a generic searchable chip input; other entity names remain free text. Bug reproduction
steps, game version and platform belong in the description; there are no separate
diagnostic fields, attachments, logs, fingerprints or telemetry.

The combined **Classes, builds, spells and abilities** topic offers optional **Class or class combination** with up to five unique class selections and up to five **Spell or ability names**. Authors may fill in either, both or neither. Items also offers optional **Relevant class or build** with the same class choices alongside item names. Zone fields allow one zone. Class and ability dashboard breakdowns remain separate. **Progression and rewards** offers an optional **Progression system** field with up to five unique catalog selections. It describes progression and acquisition; specific item or ability balance remains under the relevant topic.

The form uses one page with only identifying contextual fields: class/class combination; spell, item, craft/currency, event or asset names; zone and NPC/encounter/content names; progression systems; interface/accessibility feature; shop product; or a public communication/policy reference link. General feedback, social play, performance and customer service have no extra fields. Explanations, levels, acquisition sources, aspects and bug diagnostics belong in the main feedback text; there is no “Add more details” section. Retired contextual fields are removed from stored data and rejected in new and edited submissions. Topic groups expand from clickable headings; Studio and services appears after the game-related groups. Search reveals matching topics across groups. The nature-of-feedback selector uses compact choices with guidance for the selected option. Changing topic preserves compatible fields, title, description and intent. Removing populated incompatible fields requires an explicit discard interaction. Suggested improvement and related topics are not part of the data model or API. Their earlier stored values are discarded by the explicit retirement migration. Failed reads and writes preserve the in-memory draft; no automatic retries or persisted drafts are introduced.

Choice values are stored as strings: the canonical option name for a single choice,
or canonical names joined with `/` for multiple choices. Shared validation trims,
resolves case-insensitive exact names, removes duplicates and enforces allowed
options, length and selection count. Arrays and unknown choices are rejected.
There is no inferred alias matching. Existing saved values are not rewritten;
unknown values remain readable and appear as removable unavailable chips when
editing. Authors must replace or remove them before explicitly saving classification.
New seed imports must pass current validation. Omitting classification in an API
edit still preserves it. This change requires no schema migration.

All details are public. Customer service concerns the service process and experience, not individual tickets. Fair play concerns policy and enforcement experience, not reports identifying other players. Prompts direct individual cases to operator-configured support/report destinations when present; see [community configuration](community.md). Do not request private account, ticket, payment or medical information.

List rows show topic, intent and a compact subject summary; detail pages show
populated labelled fields. Public and manager lists accept comma-separated topic
slugs in `topics`, intent keys in `intents`, and literal case-insensitive text in
`q`. Each multi-selection uses OR; dimensions combine with AND before pagination.
Text search includes public contextual values and escapes SQL wildcard characters.
Community feedback also accepts `days=7` or `days=30`, or paired `from`/`to`
UTC dates; omitting dates means All time. Custom ranges include both dates, last
at most 366 days and cannot end after today. Presets roll back from now. The
exclusive custom upper bound is midnight after `to`. These filters apply to
creation time before cursor pagination. Selecting a topic or feedback type adds it
immediately as a removable chip; the native dropdown resets for another selection
and omits already-selected options. Values within a dimension combine with OR.
Post topic and feedback-type chips link to Community feedback with that filter added.
On the feed they preserve the other applied filters and do not duplicate selected values;
on a post detail page they open the feed with the chosen filter. Activating an already-selected
post chip does nothing: it neither navigates nor reloads results. Filter changes use
client-side routing: the URL and chips update immediately, while the last successful
results remain visible and marked busy until the new query finishes. Older requests
cannot replace newer results. Load more is disabled while results are stale or a
refresh has failed, and old pagination responses are discarded. Failed refreshes
retain previous results with an explicit stale-results message and Retry; only an
initial load uses a full loading placeholder.
Date changes apply when valid. Text search applies after a 300ms typing pause or
immediately on Enter. There is no Apply button. Clear resets search, topics, types
and dates. Removing a chip immediately updates the URL and results. Applied filters
live in the URL, while unfinished/invalid input stays local. Older multi-value
links retain one removable chip per value. The manager queue retains its existing filters without dates.

Names may change without changing stable topic slugs. Old UUID filter links must
be reselected; there is no legacy-link bridge or unclassified-post state.

Creation requires `classification: { gameId, topicId, intent, details }`. `gameId`
is set from installation configuration, and the server rejects a different game.
The selected topic defines the only accepted detail keys and value bounds. Unknown
topics, template metadata, primary/related topic properties and retired fields are
rejected, including empty values. Omitted classification on an edit preserves the
saved value; an explicit classification replaces it completely. Post responses
contain the classification, without a duplicate `tags` catalog projection.

Post content, classification, author follow and events commit atomically. Actual
changes set the edit marker; normalized no-op saves do not append events or mark
edits. Administrators cannot override author ownership. Immutable bundled topics
require no catalog locks, version conflicts or refresh requests.

The [game-package migration](migrations.md#game-packages) removes the old catalog,
join and template metadata, including archived posts. Package changes that remove
or reinterpret stored fields require an explicit migration; historical templates
are not kept as a runtime compatibility mechanism.

## Tables

Authentication remains in [the auth schema](../layers/auth/server/schema.ts). Feedback references the internal `auth_user.id`, never a Discord ID or email address. All feedback timestamps are `timestamptz(3)`; created timestamps default to now, and operations maintain update/edit timestamps explicitly.

| Table             | Columns                                                                                                                                                                 | Constraints                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `feedback_post`   | UUID `id`; text `author_id`; text `title`, `description`; required JSONB `classification`; nullable `edited_at`, `locked_at`, `archived_at`; `created_at`, `updated_at` | Primary key `id`; required author foreign key with `ON DELETE RESTRICT`; text length/nonblank checks |
| `feedback_follow` | UUID `post_id`; text `user_id`; `created_at`                                                                                                                            | Composite primary key `(post_id, user_id)`; foreign keys cascade on post/user deletion               |

Additional participation tables:

| Table               | Columns                                                                                                  | Constraints                                                                                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `feedback_comment`  | UUID `id`, `post_id`; text `author_id`, `body`; required enum `type`; nullable `edited_at`; `created_at` | Author/post references restrict deletion; body required, at most 10,000 characters; one non-Discussion opinion per `(post_id, author_id)` via partial unique index |
| `feedback_reaction` | UUID `post_id`; text `user_id`; enum `kind` (`agree`, `disagree`); `created_at`, `updated_at`            | Composite primary key `(post_id, user_id)`; removable on post/user deletion                                                                                        |

Official response and internal review tables:

| Table                        | Columns and constraints                                                                                                                              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feedback_review`            | Post primary/foreign key and optional label (`needs_action` or `resolved`). Manager-only storage; absent rows and a NULL label both mean unlabelled. |
| `feedback_official_response` | UUID `id`, `post_id`; text `author_id`, `body`; `created_at`. Author/post deletion is restricted.                                                    |
| `feedback_notification`      | UUID `id`, `response_id`; text `user_id`; nullable `read_at`; `created_at`. Unique `(user_id, response_id)`; recipient deletion cascades.            |

Creating feedback inserts the post and the author's follow in one transaction. Publishing an official response, creating follower notifications also commit or roll back together. Follow changes and publication serialize on the post row so recipient membership has one defined ordering.

Titles are limited to 200 characters and descriptions to 10,000. Content is rendered as plain text, without executing markup.

Indexes support newest-first browsing, topic filtering, author lookup, and user follows. Pagination uses creation time plus ID to handle equal timestamps deterministically. Search uses literal case-insensitive substring matching across title, description and public contextual values; it has no dedicated full-text search index. Reassess search indexing with actual data volume rather than changing search semantics accidentally.

Classification is one JSONB value matching the shared backend/frontend contract:
`gameId`, `topicId`, `intent`, and `details`. The database checks its exact shape and
indexes `topicId`; shared validation checks the selected game's topics and fields.
There are no topic-definition or post/topic-join tables.

## Contribution retention

Deleting a user must not delete their contributions. Author foreign keys currently block physical deletion when posts, comments, official responses, or application events reference the user. Human event actors use restrictive deletion; deleting an account must not turn its events into system actions. Posts with comments also cannot be physically deleted. Removable reactions and follows are not retained if their account is eventually deleted. A future explicit anonymization/deletion workflow must decide how to retain attribution and handle personal data before the public pilot. There is no self-service deletion endpoint.

Public responses expose the author's current display name. They omit email, session data, provider identities, and privileged-role assignments. Administrator status does not make a contribution official.

## Discussion and reactions

Opinions and Discussion are flat, public, chronological, and loaded in batches of 20 (maximum 50). Stored opinion types are `same_experience`, `context`, `different_view` and `suggestion`; `discussion` identifies a Discussion comment. Type is non-null. Default comment/feed reads return opinions only; `type=discussion` returns Discussion and the feed's `type=team` returns only official responses. Filters apply before pagination. Feed reads return public viewer participation capabilities and their saved opinion in the same consistent snapshot, independently of pagination. No internal author IDs or private review fields are exposed.

The community view uses `?contribution=discussion` for Discussion; otherwise it shows Opinions. Official response history loads independently of community navigation. Direct response links resolve in the independent Official responses section without changing the community view. Direct comment links use the independent `comment` parameter and select the owning space; an opinion outside its current page may be shown separately. Manual view changes clear linked targets so Discussion and official responses cannot reappear in Opinions. A member's own opinion remains available for editing regardless of the current opinion page. Plain text is escaped and only HTTP/HTTPS URLs become links.

Creation checks post authorship and an existing opinion under actor/post locks, with a partial unique index as database enforcement. A successful create returns the saved public comment; the UI applies that opinion and removes the creation form before refreshing. A failed refresh cannot turn a confirmed opinion into another create attempt. Post authors are directed to Discussion; members with an opinion are directed to their saved opinion by the reaction invitation.

Each signed-in member may select Agree or Disagree, change their choice, or select it again to remove it. Authors may react to their own posts. Counts remain separate, with no score, ranking, visibility, or reputation effect. Neither choice implies following a post. An optional “Add a comment” action focuses the normal comment form; reactions and comments remain independent.

## Editing and failed requests

Authors may edit their own post text, classification and contextual details, and ordinary comments. Internal review is excluded. A text, classification/detail, or contribution-type change sets `edited_at`; an unchanged save does not. Authors may change their opinion type. Opinion body and type changes require 10 minutes since publication or the last successful change; unchanged saves neither consume nor restart the cooldown. The server checks the stored timestamp under the comment row lock, so concurrent edits cannot bypass the limit. Rejected edits return 429 with Retry-After and retain the editor draft. Discussion edits have no such cooldown. Edits cannot convert an opinion into Discussion or vice versa. Omitting type preserves the current value; explicitly clearing it is rejected. There are no original-content copies or revision tables. Existing reactions and comments remain attached after edits.

Post and comment edits are authorized to the original author and use the latest successful save. They have no numeric versions or conflict-review UI. The server returns the saved public resource from the mutation transaction; the browser immediately applies that confirmed content and edit marker without depending on a second fetch. Subsequent refresh failures are separate read errors.

Feedback writes have no idempotency keys or receipt table. The browser sends each mutation once and does not automatically retry it. If the response is lost, the form retains its text and asks the user to check the saved content before submitting again. A post retry during its cooldown returns 429; a later retry can create another post. A repeated opinion creation is rejected because the member already has an opinion; a repeated Discussion creation can create another comment. Repeated changed opinion edits are subject to the 10-minute cooldown; other repeated edits save the submitted content; repeated official publications can create separate responses. No concurrency version is required for either. Reactions, follows and read markers simply set the requested state; repeating the same state is harmless, while a later request for a different state applies that change.

Every comment create request must include a valid opinion type or the Discussion discriminator. Omitting type on edit or omitting classification preserves the existing value.

Official publication is independent of internal review and accepts only response text. Label changes explicitly set `needs_action`, `resolved`, or `null`; there is no numeric version or comment checkpoint. Bulk label changes authorize the manager once and apply the requested changes atomically, retaining normal post availability checks. Community-manager authorization is checked once at the HTTP boundary after parsing. An authorized request may finish after revocation; subsequent requests must authorize again.

## Persistence and concurrency

Use cases coordinate capability-owned persistence functions by passing one transaction explicitly. Post creation includes its author follow; official publication includes the immutable response and follower notifications. Business mutations append their [event metadata](events.md) in that same transaction. See [capability ownership and transaction boundaries](architecture.md#operations-spanning-capabilities) for code locations.

Creation inserts the classified post and author follow atomically. An actor row lock serializes creation-limit checks and inserts. Failed writes roll back their content and do not consume an allowance. Migration `0006_remove_write_receipts.sql` drops only obsolete receipt records, preserving posts, comments and their timestamps.

Official publication locks the post and atomically writes the immutable response and follower notifications. Follow changes take the same post lock. Lock/unlock/archive decisions and content writes serialize on the post row; writers check the current locked/archived state under that lock. Following checks archive state but is allowed while locked. The HTTP boundary requires community-manager access; administrator alone is insufficient. Actor creation locks use `FOR NO KEY UPDATE`, allowing notification foreign keys to reference other active members. Role revocation is not coordinated with these locks.

Public outcome reads use one repeatable-read snapshot for the latest response summary, follow state and capability flags. Internal review reads have their own manager-only projection. Participation reads use one snapshot for the selected feed, eligibility and the viewer's own opinion. Each exclusive feed is bounded before pagination; there is no merged comment/response feed. Reaction totals and the viewer's selection come from one query. Inbox entries and the unread count share one repeatable-read snapshot. Public post reads also keep text, topics and classification coherent. Responses explicitly select public fields.

Public post lists sort by `(created_at DESC, id DESC)`; comments and discussion sort ascending. Manager queue ordering is oldest-first, newest-activity, or most-comments, with deterministic tie-breakers. Filters apply before pagination, and each list reads an extra row to determine whether another page exists. Millisecond timestamp precision matches JavaScript cursor serialization. Publication timestamps are assigned after locking the post, strictly later than prior responses and comments. Comment creation serializes on the post row and assigns timestamps strictly after earlier comments and responses, preserving chronology for comments-since-response counts even within the same clock millisecond. Notifications inherit the publication timestamp; ordinary comments never notify.

## Posting limits

Each member can create one post per `FEEDBACK_POST_WINDOW_SECONDS` (default 60). The most recent stored post determines the cooldown, so it survives service restarts and works across application instances. Concurrent creations by one author are serialized. Failed validation or a rolled-back insert does not consume the cooldown.

Comment and official-response limits count their existing rows within `FEEDBACK_PARTICIPATION_WINDOW_SECONDS` (default 60): `FEEDBACK_COMMENT_MAX=10` and `FEEDBACK_RESPONSE_MAX=20`. Edits, reactions and follows have no separate per-operation quota or request-history state. All settings accept integers from 1 to 86400.

Limits return 429 with `Retry-After`. Authentication and origin checks apply before submission. Request validation returns 400 with field errors; unauthenticated writes return 401 and invalid-origin writes 403.

## Verification

See [Testing](testing.md) for commands, coverage, and the dedicated database/application restart scenario. Database tests always use disposable suite databases.

## Request and startup boundaries

Feedback mutation bodies are capped at 128 KiB before full buffering, including chunked requests, with HTTP 413 for excess bytes. Field validation still precedes request authorization. The limit must accommodate valid maximum-length Unicode content. Authentication configuration is validated at startup; readiness additionally checks the required migrated schema, while liveness remains a process check.

## Feedback dashboard

**Statistics** at `/feedback/dashboard` and its analytics endpoint are public by default, including to anonymous visitors. Setting [`statisticsPublic`](community.md#configuration-files) to `false` restricts the navigation, page and API to community managers or administrators. Requests validate filters before any required session and role checks. Projections contain public post data only; private review labels, comments-since-response counts and manager actions retain their existing authorization.

The [dashboard target](design/README.md#feedback-dashboard-target) shows two summary
counts, a full-width chart and read-only topic/subject breakdowns. Search and exploration
belong to Community feedback; Statistics has no search form, result list or drilldowns.
The window remains the last 30 days, ending now. Legacy exploration query parameters on
the page are ignored so hidden filters cannot alter the displayed figures.

The overview shows Feedback posts and Bug reports. **Bug Reports | All feedback** switches
the chart between broken-intent posts and all posts; **Weekly | Monthly** chooses bucket
size. The page defaults to **All feedback / Monthly**. These two choices persist in its
URL and browser history. The groups have separate, spaced buttons and wrap on narrow
screens. Weekly buckets run Monday–Sunday in UTC; monthly buckets follow calendar months.
Both are clipped to the rolling window and labelled partial. These are counts of submitted
posts, not confirmed defects, unique players or sentiment estimates. Bars expose readable
counts and descriptions without being clickable or keyboard stops.

**Feedback by topic** ranks distinct posts per primary topic, sorted by count then topic ID.
Each post belongs to exactly one topic. Topic labels come from the selected game package.
Topic and named-subject rows are plain table rows, without links or filter actions.
Subject-category tabs change which rows are displayed, not the scope of the statistics.

Named-subject categories, labels and source mappings belong to the selected game package. The same validated definitions drive server queries, URL validation and dashboard tabs. Sources identify topic IDs and fields; topic names do not affect grouping. See [configuration instructions](community.md#dashboard-subject-groups). The default mappings are:

| Subject | Stored fields                        |
| ------- | ------------------------------------ |
| Zone    | `encounters.zone`, `quests.zone`     |
| Item    | `items.names`                        |
| Ability | `abilities.names`                    |
| Class   | `abilities.classes`, `items.classes` |

Names are trimmed, internal whitespace collapsed and case ignored within each type. Exact catalog options remain atomic, including hyphenated zone names. Otherwise slash (`/`), ASCII hyphen (`-`), comma (`,`) and semicolon (`;`) separate names in configured sources, including individual entries in name arrays. Empty pieces are ignored. Whitespace alone never separates names: `Harm Touch` and `Shadow Knight` remain whole names. A post counts once per normalized subject, even with repeated names. Subject rows may overlap and cannot be summed into a post total. Display text preserves a stored spelling; no alias inference joins PoH and Plane of Hate. The default configuration does not classify mixed crafting/economy names as items. Changing subject mappings changes the current analytics projection. Changes to the meaning of stored fields require a migration; there is no alias inference; the selected game supplies canonical choice options. Coverage counts posts with at least one supported named subject.

Use Community feedback for literal, case-insensitive search over titles, descriptions
and public contextual values. It excludes comments and private notes. Search matches and
explicit named-subject counts remain different measures.

The analytics API retains its existing filtering/result contract for compatibility;
the Statistics page requests only its fixed window and chart display choices.
The GET `/api/feedback/analytics` contract accepts `days` (7 or 30, default 30), optional
paired `from`/`to` dates (overriding the rolling window), optional selected-game `topicId`,
`period` (`week` or `month`), optional `chart` (`bugs`, the default, or `feedback`), a paired
`subjectType` (configured group ID) and `subject`, optional `q` and `intent`, `bucket`
(returned clipped start date), and positive `page`. Exact-subject input must normalize to
one distinct name; multiple delimited names are rejected. Responses include ranked
`topics` with `topicId` and `posts`. API result pages
contain ten newest-first public summaries with a stable ID tie-breaker; oversized pages
clamp to the final page. Invalid or expired API bucket filters return a validation error. Range bounds are exact UTC ISO timestamps. Bucket bounds are exclusive UTC dates
encompassing their days; all bucket queries also apply the exact global range bounds.

Overview, topic and subject rankings, chart and matching results are computed on demand in a single repeatable-read, read-only snapshot. All exclude archived posts, include locked posts and use creation time. Edits can change historical counts because this is a projection of current content, not an immutable event-time report. No private metrics, subject catalog, cache, database migration or business event is introduced.

Chart controls remain mounted during loading and errors, preserving keyboard focus.
Changed chart selections clear previous figures so counts cannot describe the wrong
selection. Same-selection refresh failures may retain data only with a stale indication;
Retry preserves the selection. Authorization failures clear loaded figures. In restricted
mode, account changes unmount the previous account’s view. Late responses and responses
after unmount cannot replace current results. Empty states remain readable, with labelled
zero buckets.
