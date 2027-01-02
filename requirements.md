# Opine — first-version requirements

## Product goal

Make submitting, reading and reviewing game feedback a good experience for players and community managers. Keep individual experiences and differing views readable without requiring people to follow a debate. Structured opinions capture each member's perspective; a separate Discussion space supports questions and exchanges. Community managers can triage feedback privately and communicate the team's response publicly.

The first version must work without volunteer curation. Its core loop is: submit feedback → gather individual opinions → receive an official response → follow the outcome. The proposal, opinions, Discussion and team position remain distinct. Agree / Disagree reactions are a secondary signal. The participation model aims to reduce conversational noise; it does not promise to prevent hostility.

This is the first-release boundary, replacing the broader draft. `V1-` identifiers belong to this reduced scope. Deferred features are not prerequisites for release.

Implementation status and the agreed sequence live in [the implementation checklist](docs/TODO.md). Unfinished release requirements remain in scope; the deferred list below is not a backlog that must be completed before launch.

## Scope and operating model

- V1-S01: Support feedback about player experiences and proposed improvements. A player shall not need to propose a solution to describe a concern.
- V1-S02: Accept suspected bugs as ordinary public feedback, with reproduction steps, game version and platform in the description when useful. Separate bug tracking, attachments, logs and telemetry remain outside scope.
- V1-S03: Preserve substantive criticism and differing experiences. Agree / Disagree reactions indicate participating accounts’ views, not a representative survey or a promise of priority.
- V1-S04: Serve one community per installation. Independent communities can operate their own installations and data.
- V1-S05: Community managers handle official responses and basic moderation in v1. Administrators manage access and installation settings. There is no separate curator or volunteer moderator role in this version.
- V1-S06: Fit alongside the community's existing Discord through Discord sign-in and ordinary links. Discord bots, automatic cross-posting, and migration of existing conversations are not required.

## Appearance

Visitors and members can choose System, Light or Dark appearance without signing in.
System is the default and follows the device preference. The browser remembers an
explicit selection across visits. Each palette is independently customizable and
must maintain readable text, controls and status indicators.

## Access and roles

The public About page is linked from the main navigation and explains Opine's purpose,
the opinion and Discussion model, and how official responses support feedback review.
About appears before Community feedback in the main navigation. Opening the home URL
in a new browser leads to About once; subsequent visits lead to Community feedback.
Direct links keep their destination and count as a visit. A browser-local visit cookie
lasts one year and is refreshed on visits; clearing it makes the next home visit new again.
If cookies are unavailable, browsing still works and home opens About.

- V1-F01: Visitors shall be able to browse, search, and read public feedback, comments, and official responses without signing in.
- V1-F02: Members shall sign in before posting, commenting, reacting to feedback, or following feedback. Discord shall be the only enabled sign-in method in v1. Public contributions shall identify members by a display name.
- V1-F03: Support member, community manager, and administrator roles. An account may hold multiple roles; privileged accounts retain ordinary member capabilities.
- V1-F04: Only community managers shall publish official responses, manage private review tracking, or lock, unlock and archive feedback posts. Administrative access alone shall not confer these powers or make contributions official.

## Feedback and discussion

- V1-F05: Each feedback post shall contain a title, feedback description, one required primary topic and intent, optional topic-specific details, author and creation time. New posts shall await private manager review.
- V1-F06: Each member shall be able to add, change, or remove one Agree or Disagree reaction per post, including their own posts. Display separate counts for the two reactions, never a combined score. Feedback list cards show four compact icon-and-number totals: opinions, Discussion comments, Agree, and Disagree; official responses do not contribute to opinion or Discussion totals. Reactions shall not affect ranking, visibility, account reputation, or moderation. There shall be no comment reactions. Both reactions may invite an optional, independent typed contribution. A reaction does not determine the contribution type, and contributing does not require reacting.
- V1-F07: Members other than the post author may publish one opinion per post, choosing Same experience, Context or example, Different view, or Suggestion. The limit applies across all opinion types and is enforced on the server, including concurrent submissions. Authors may edit their opinion and its type once every 10 minutes, measured from publication or the last successful change. Unchanged saves do not restart the cooldown. Post authors may edit their proposal but cannot publish an opinion on it. All members, including the post author, may participate in a separate flat Discussion with multiple plain-text comments and links, subject to rate limits. Questions belong in Discussion. Nested replies, attachments and rich text remain outside v1.
- V1-F08: Feedback pages shall default to Opinions, with all opinion types interleaved by posting time. Readers cannot filter out individual opinion types. All types share bounded chronological pagination. Discussion is a separate community view. Official responses have an independent section directly above Community feedback, after any management controls. Display author, publication time and opinion type or official badge. A member's own opinion remains accessible for editing outside the current opinion page. Direct links select their owning space; manual view changes must not pull entries from another space into the selected view. Comment volume shall not affect public feedback-list ranking.
- V1-F09: Authors shall be able to edit their own posts and ordinary comments. Edits shall display an edited indicator and retain only current content, the last edit time. Original text and intermediate revisions shall not be retained. Unchanged submissions shall not count as edits. Authors may edit post text and classification/details. Existing comments and reactions remain attached after edits.
- V1-F10: Posts, comments, and official responses shall have stable direct links suitable for sharing in Discord.
- V1-F11: Feedback pages shall display the proposal, management controls when authorized, Official responses, then Community feedback. The team response shall be visually distinct, with an Official response indicator when present; otherwise say no official response exists. The Official responses section lists the complete chronological history through pagination and remains visible when switching between Opinions and Discussion. Summaries and curated highlights remain outside v1.

### Contribution types

Each new opinion requires an explicit type choice, with no preselected default. Members choose the main purpose when their opinion covers several points. Types are independent of post topics, intent and Agree / Disagree reactions. Discussion has no opinion-type selector. Official responses use a separate CM action.

| Type               | Purpose                                                  | Composer guidance                                                   |
| ------------------ | -------------------------------------------------------- | ------------------------------------------------------------------- |
| Same experience    | Describe a similar experience supporting the feedback.   | How does your experience support this feedback?                     |
| Context or example | Add relevant details, observations or concrete examples. | What context or example would help others understand this feedback? |
| Different view     | Offer a contrasting viewpoint, concern or tradeoff.      | What do you see differently, and why?                               |
| Suggestion         | Propose a change, alternative or refinement.             | What would you suggest, and how would it help?                      |

## Official responses and outcomes

- V1-F12: Publishing an official response shall be an explicit community-manager action. Ordinary comments from privileged accounts shall not automatically carry an official badge.
- V1-F13: Official responses shall display a distinct team badge and publication time. All responses remain accessible in the paginated Official responses section directly above community participation. Corrections use a new official response, preserving the earlier record unless moderation restricts it.
- V1-F14: Public feedback shall have no workflow status or roadmap commitment labels. Posts with any explicit official response shall show an **Official response** indicator linking to the latest response. A response does not imply resolution or a delivery commitment.
- V1-F15: Community managers shall communicate acknowledgements, decisions and outcomes through official response text. Publishing a response shall not change the private review label.
- V1-F16: Community managers may optionally label feedback Needs action or Resolved, or remove its label. New feedback is unlabelled. Labels are internal organizational choices, independent of reading, comments, official responses, locking and archiving; there is no required review workflow.

## Discovery and the CM work queue

- V1-F17: Public feedback lists shall show newest posts first and support literal, case-insensitive text search of titles, descriptions and public contextual values, plus topic and intent filters. Automatic duplicate suggestions and popularity rankings are outside this iteration.
- V1-F18: Community managers shall have a shared queue with the same text search, topic and intent filters and All (default), Unlabelled, Needs action and Resolved views. They may sort oldest first, by newest activity, or by most comments, and set or remove labels individually or in bulk. An informational member-comment count since the latest official response is independent of the label; before any official response it has no baseline and is shown as unavailable. There is no assignment, per-manager read tracking, acknowledgement checkpoint, or requirement to load discussion before changing a label.
- V1-F19: Private review labels and manager queue data, including comments-since-response counts, shall be returned only from manager-authorized endpoints. Store labels separately from public posts and use explicit public projections, including for manager callers. Anonymous visitors, members, administrators without the community-manager role, and revoked managers shall not receive internal review data.

## Public statistics

- V1-F30: Everyone shall have a Statistics page by default, showing post/bug totals, read-only topic and named-subject counts, and a chart switchable between Bug Reports / All feedback and UTC Weekly / Monthly buckets. The page defaults to All feedback / Monthly over the last 30 days. Partial buckets are labelled. Search, feedback results and clickable drilldowns belong on Community feedback, not Statistics. Bug reports mean the author's broken intent, not confirmed distinct defects. Setting `statisticsPublic: false` restricts Statistics navigation, page and API to community managers or administrators.
- V1-F31: Community feedback shall offer a full-width search/filter panel with literal text search, topic and intent filters, All time (default), Last 7 days, Last 30 days and inclusive custom UTC dates of at most 366 days ending no later than today. Native Topic and Feedback type dropdowns shall add selections immediately as removable chips, using the former Statistics styling. Valid date changes apply immediately; search applies after a short typing pause or Enter. There is no Apply button. Topic and feedback-type chips on posts shall link to the filtered community feed, adding to existing feed filters without duplicates. Clear filters and shareable URLs restore applied state. Named-subject categories and source mappings remain game-defined; canonical options remain whole and other names split on slash, hyphen, comma and semicolon with case/whitespace normalization and no inferred aliases. Statistics excludes archived posts, includes locked posts and exposes no private review data. The [dashboard target](docs/design/README.md#feedback-dashboard-target) governs presentation.

## Following and notifications

- V1-F20: Members shall be able to follow and unfollow posts. Authors shall automatically follow their own new posts and may unfollow them.
- V1-F21: Followers shall receive one in-platform notification per new official response, linked to that response. Private review actions shall not notify followers.
- V1-F22: Members shall be able to see unread notifications and mark them as read. Ordinary comments shall not trigger notifications in v1; email, push, and Discord delivery are deferred.

## Basic moderation and administration

- V1-F23: The installation shall publish community rules distinguishing criticism and disagreement from prohibited conduct. Negative sentiment alone shall not justify moderation.
- V1-F24: Community managers shall be able to lock and unlock whole feedback posts. A locked post remains readable and displays a Locked indicator. While locked, reject post/comment edits, new comments, reaction changes, official response publication, including attempts by privileged users. Following/unfollowing and reading notifications remain available. A CM may unlock the post to resume participation or archive it.
- V1-F25: Community managers shall be able to archive a whole feedback post by setting `archived_at`. Preserve its stored content and related records, but exclude the post and its related content from ordinary reads and writes. CMs may explicitly include archived content in private read-only inspection using Show deleted. There is no unarchive UI.
- V1-F26: Archived posts shall be absent from ordinary lists, search, queues, direct links, discussions, official-response/outcome/reaction reads, notifications and unread counts. Private CM inspection is the only content-read exception. Direct links shall return the normal unavailable/not-found result, without exposing archived titles or text. Archived posts shall not generate follower notifications; existing notification rows remain stored but are excluded from visible inboxes and counts. Lock/unlock/archive actions shall not generate follower alerts.
- V1-F27: CMs shall be able to archive individual opinions and Discussion comments, apply or lift posting timeouts and permanent bans on non-privileged accounts, and attach optional private notes. Deletion/timeouts apply without confirmation; permanent bans require confirmation with an optional unchecked “Also hide all user contributions on Opine” checkbox. Every removed contribution remains stored. CMs and administrators cannot be restricted. A private moderation workspace shall support archived-content inspection, event history and action counts by feedback and targeted user. Reports, appeals, content restoration and standalone official-response deletion remain deferred. Detailed behavior is defined in [moderation rules](docs/feedback.md#individual-moderation-and-posting-restrictions); remaining implementation work is tracked in [the plan](docs/plans/moderation-tools.md).
- V1-F28: Administrators shall have a documented way to grant and revoke community-manager and administrator roles. Installation configuration shall provide the public name, rules and community link. A full settings or branding editor is not required; moderation-review contact is deferred with appeals.

- V1-F29: Each installation shall select one code-defined game package that supplies its [topics](docs/feedback.md#topics-and-intent), names, decorative icons, descriptions, groups, optional fields and dashboard subject mappings. The initial package is `eqlegends`. There shall be no template selection or topic administration UI/API. Author forms collect one explicit primary topic and one intent, without preselected defaults, and support no suggested-improvement or related-topic fields. Retired fields and their stored values are removed. The `eqlegends` package combines classes, builds, spells and abilities in one topic with independently optional class/class combination and spell/ability names. Every writable user-authored field shall have a form control; only validated frontend machinery is exempt. Items also supports optional relevant class/build. All contextual fields are optional. Game packages may define unique allowed options for a generic searchable chip input, supporting single or multiple selections. EQL class fields select up to five classes and zone fields select one zone from its code-owned catalog; other entity names remain free text. Topic/field changes are code changes with explicit migrations when stored data is affected. Historical templates and retired data are not retained. Administrators cannot rewrite another author's classification. Customer-service feedback concerns the service process, and fair-play feedback concerns policies and enforcement experience; individual tickets and player reports belong in configured private channels.

## Presentation and accessibility

Use the approved layout in the [feedback design reference](docs/design/feedback-direction.png), with the current palette and implementation rules in [Visual direction](docs/design/README.md). Keep compact feedback rows, quiet secondary controls, and a distinct labelled official-response treatment. Reserve serif type for the identity and major titles; use readable sans-serif type for discussion, metadata, and controls. On desktop, a supporting response/follow column sits alongside the proposal. Reading order remains proposal, management controls when authorized, Official responses, then community contributions. Use Opinions and Discussion view controls. Compact opinion-type checkboxes align beside the Community feedback heading on desktop and wrap on narrow screens. Use a plain-text opinion composer with an explicit type choice and prompt, and a separate plain-text Discussion composer without type choices.

The approved image replaces the earlier simplified visual target. The original [example.png](example.png) remains background context for the interaction model, not a feature checklist. Image labels and fixtures are illustrative: use actual authors and dates and Comment link permalinks; illustrated status labels and nested Reply actions are outside the current model. Community-maintained summaries, curated highlights, related feedback, avatars from external providers, and popularity rankings remain outside this change. Manager response tools are disclosed on demand; server authorization remains mandatory for manager actions. Form input stays in memory only; reloading or leaving a form may discard unsaved input. Draft persistence, restoration, and offline replay are outside the current scope.

- V1-U01: Use the Opine identity: a warm copper-gold O-shaped ring enclosing a pine tree, followed by lowercase "pine". Together they read Opine. Use a native SVG mark that remains clear at header size. The accessible name "Opine" shall remain available independently of the stylized letters.
- V1-U02: Primary participation actions shall be adding a typed contribution and following updates. Agree / Disagree remains an optional secondary action, with separate counts and visible labels alongside any icons; disagreement shall not be styled as an error. Contribution-type choices and discussion filters shall support keyboard use and clearly indicate selection. Discussion guidance shall welcome supporting and differing views.
- V1-U03: Prioritize desktop composition for this iteration. Retain a simple narrow-screen layout that stacks the supporting column, wraps controls, and keeps ordinary content readable without horizontal page scrolling. A separate mobile navigation or mobile-specific redesign is deferred. Primary actions shall support keyboards, accessible names, and visible focus indicators.
- V1-U04: Text and controls shall meet WCAG 2.2 AA contrast requirements. Status and official-response identification shall not rely on color alone.
- V1-U05: Forms shall identify invalid fields and preserve entered content after validation errors.

## Technical and operational baseline

- V1-T01: Publish the source under an open-source license and document installation, configuration, upgrades, and routine operation for a single-community deployment.
- V1-T02: Enforce authorization for every protected read and write, including lock/archive actions, role changes, and notifications.
- V1-T03: Validate user input and render it without executing embedded active content. Protect sign-in and sessions, and support encrypted transport in deployment.
- V1-T04: Apply configurable limits to sign-in attempts, post creation, commenting, and official publication. Post creation allows one successful post per member per 60 seconds by default; creation limits use existing stored content. Edit, reaction, and follow operations do not require separate request-history counters.
- V1-T05: Mutations shall not retry automatically. After an uncertain response, the interface shall advise checking saved content before submitting again. Post cooldowns prevent immediate duplicate posts. Repeated post or Discussion creates may produce duplicates; opinion creation still enforces one per member/post. Reactions, follows, and read markers set the requested state without replay records.
- V1-T06: Post and comment edits shall use the latest successful authorized save. Official responses shall be independent append-only publications. Private labels shall set the requested value without a numeric version or comment checkpoint.
- V1-T07: Current content, edit markers, accounts, roles, reactions, private review tracking, follows, notifications, post lock/archive state, and application events shall persist across service restarts.
- V1-T08: Lists, discussions, audit records, and work queues shall load in bounded pages or batches.
- V1-T09: Document backup and restoration of all persistent records and installation configuration. Verify recovery of a working installation through a documented restoration check before release.
- V1-T10: Record operational errors without exposing credentials or archived content.
- V1-T11: Keep private account information out of public profiles, contributions, and history. Document account deletion, attribution, and retention behavior, including how an operator handles deletion requests; a self-service deletion interface is not required in v1.
- V1-T12: Use Nuxt and TypeScript for a client-rendered SPA (`ssr: false`) and Nitro server endpoints in one Node application deployment. Access PostgreSQL only from server code, using Drizzle and reviewed, committed SQL migrations. Authentication callbacks and sessions shall run on the server under the same origin as the SPA.
- V1-T13: Use Better Auth with its Drizzle adapter for PostgreSQL and database-backed sessions. Enable its built-in Discord provider as the only v1 sign-in method. Use internal Opine user IDs for authorship, roles, and participation history, with external provider identities linked to those users. Retain Better Auth's extension path for future OAuth/OIDC providers or custom authentication plugins without changing feedback ownership or Opine's authorization model. Future account linking shall require explicit authenticated proof of ownership rather than automatic matching by name or email. A Daybreak integration depends on a supported identity interface supplied by that team and is not part of v1.

## Application event log

- V1-T14: Record successful post creation/editing, comments, official publication, moderation, reactions, follows and role changes in an internal append-only event log. Commit each event with its mutation and omit unchanged operations. Store typed event metadata rather than content copies, secrets or complete requests. A nullable actor reference explicitly identifies system actions; preserve human references when accounts are retained. There is no public event endpoint; only CM-authorized moderation history exposes the moderation subset, including private moderator notes. See [event log](docs/events.md) for the schema and event vocabulary.

## Explicitly deferred

These are possible later additions, not a committed roadmap:

- Community curators, separate volunteer moderator permissions, maintained summaries, source-linked summary points, and highlights.
- Nested replies and manually featured responses. Separate Opinions and Discussion views are included in v1.
- Automatic similar-post suggestions, related or duplicate links, merged counts, and moving discussions.
- Reports and private report queues, content restoration, standalone official-response hiding, and appeals/review-contact workflows.
- An unarchive UI. Archived content remains inspectable only through explicit CM-only reads.
- Assignments, internal notes, saved queues, popularity feeds, and per-manager read tracking.
- Discord bots, automatic cross-posting, conversation imports, and notifications outside the application. Discord sign-in is included in v1.
- Additional sign-in providers, including a potential Daybreak integration, and an account-linking interface. The identity model and authentication tooling shall allow these to be added later.
- Attachments, rich text editing, profile customization, and an interactive branding editor.
- Application-level content exports and multi-community hosting in one installation. Full operational backups remain required.
- Bug-report diagnostic fields, persisted drafts, restoration of unsaved forms, offline replay and a separate mobile redesign. Basic narrow-screen readability and accessibility remain required.
- A self-service account-deletion interface. A documented operator process for deletion/anonymization requests and contribution retention remains required.

CI automation is included in the Render deployment setup. The workflow runs local-equivalent validation before deployment; hosted CI, deployment and release checks still need verification as recorded in [the implementation checklist](docs/TODO.md).

## First-release acceptance

A player can find or submit feedback; another player can choose a contribution type and add context, a different view or a suggestion in their single opinion, and ask questions in Discussion. Readers can browse all opinion types together and find official responses without scanning the entire discussion. A CM can acknowledge the feedback and respond with a visible official explanation, and followers can see the response and eventual outcome. Agree / Disagree remains available without driving ranking or obscuring substantive contributions. This works without a curator. Basic moderation, access controls, accessibility, and a successful backup restoration are part of release readiness.

Before a public pilot, provide CM lock/unlock and archive controls with consistent server enforcement across content, direct links, work queues and notifications. Complete community configuration and rules, the operator retention process, production sign-in checks and accessibility verification. Record a successful backup restoration, rather than treating a service restart as proof of recovery. Publish Opine under the [MIT License](LICENSE), preserving third-party license notices. The broader moderation features listed above are not prerequisites for this initial release.
