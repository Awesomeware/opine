# Implementation checklist

## Local Discord feedback sample

- [x] Add an additive local [reviewed-sample seed command](development.md#seed-the-reviewed-discord-sample-locally), preserving full OP text and reviewed classifications.
- [x] Implement and verify the standalone [forum OP exporter](development.md#export-discord-forum-opening-posts-locally):
      paced user-account requests, exact opening posts, pseudonymous JSON, and the current classification catalog.
      Offline tests, lint, formatting, types, production build and implementation review pass.
- [x] Collect the user's reduced sample of the latest 25 opening posts, review privacy, and classify
      titles and full opening text semantically. The successful 2026-12-26 collection used three
      requests; all classifications validate, 20 contain optional details, and eight have review flags.
      Local JSON and credentials remain gitignored. Database import is a separate task.

## Convenient moderation — ready for local review

- [x] Implement individual opinion/Discussion archival, timeouts, posting bans, private notes,
      permanent-ban confirmation with optional hide-all, and contextual reversal menus.
      CM/admin targets cannot be restricted; deletion and timeouts need no confirmation.
- [x] Add a CM-only moderation workspace with paginated history, action counts by feedback/user,
      and explicit **Show deleted** inspection of retained content.
- [x] Organize Users, Feedback and Event log into compact tables on separate tabs, with
      server-side search/status filters, sortable user counts and on-demand inspection.
- [x] Make moderation filters, sorting, drill-downs and pagination shareable through the URL,
      following the standard page-query pattern with reload and browser-history coverage.
- [x] Add local-only fictional banned/timed-out members, archived posts/comments, and temporary
      demo login links. Reseeding preserves subsequent moderation changes.
- [x] Pass automated verification: lint/format/types/build, unit/database/application/component
      tests, migration preservation and restart checks. See the plan for evidence and fixed failures.
- [ ] Complete the user's local manual review, including the compact three-tab table redesign.
- [ ] Finish custom date/moderator filters, intervention grouping, inspection entrypoints in
      the review queue, and remaining coverage in the [implementation plan](plans/moderation-tools.md).
- [ ] Verify and authorize a deployment separately; old application versions cannot enforce the
      new restrictions or hide archived contributions.

- [x] Open About on a browser’s first home visit, preserve direct links, and place About first in navigation.
- [x] Add a public About page in the main navigation explaining the feedback, opinion,
      Discussion and official-response model.

- [x] Add independent light/dark palettes and a cookie-backed System / Light / Dark preference. Verified both palettes, contrast, pre-app initialization, blocked cookies, persistence, keyboard controls and responsive layouts locally. See [theme foundations](ui.md#theme-foundations).

- [x] Apply the [copper/aquamarine theme and icon palette](design/README.md#copper-aquamarine-palette-and-icon-intent), with readable contrast and desktop/narrow verification. See [local evidence](release-acceptance.md#copper-aquamarine-refinement--2026-12-17).

- [x] Independent paginated Official responses above Community feedback, with chronological mixed-type opinions and no opinion-type filter controls. Verified locally, including response links, keyboard pagination and publication recovery.

## Opinions and Discussion — deployed

- [x] One editable opinion per non-author member, separate Discussion open to the author, and distinct official response history. Opinion types are Same experience, Context or example, Different view, and Suggestion. See [participation rules](feedback.md).
- [x] Verify authorization, concurrent submissions, feed separation, editing, keyboard journeys, failure recovery, direct links, and restart persistence locally. Analytics and back-office expansion remain out of scope.
- [x] Apply the [prototype cutover](migrations.md#opinions-and-discussion-prototype-cutover).
      Production was explicitly reset and reseeded on 2026-12-17 with revision `6449d44`.
      CI passed on rerun after one component-test timeout. Hosted readiness, public reads,
      participation counts and anonymous denial on the review endpoint passed; seven posts,
      eleven opinions and four Discussion comments were verified before reopening traffic.

First milestone complete: **a player signs in with Discord, submits feedback, and shares a public link that works after a restart.**

Work through these steps individually. Each step should include its schema changes, UI, endpoints, and relevant tests. The [requirements](../requirements.md) define the release scope.

The core feedback loop and steps 1–9 are complete locally; see the [release acceptance evidence](release-acceptance.md). The next work is **#10: final deployment and retention checks**, required before a public pilot. The repository is licensed under [MIT](../LICENSE). Render deployment files and CI configuration live on `main`; the remaining hosted acceptance checks are tracked in #10.

## Public statistics

- [x] Keep community-feed filter changes within the SPA and retain successful results
      while refreshing. Preserve selected-chip no-ops, show retryable refresh failures,
      cancel superseded searches and discard stale pagination. Verified locally with
      lint, formatting, both typechecks, production build, 102 application/restart browser
      checks and 77 component checks. The first run exposed Nuxt watcher serialization
      and an ambiguous status locator; direct refresh cancellation and a scoped locator
      corrected those failures. Independent review also caught selected-link event ordering;
      capture-phase handling now passes a duplicate-URL regression. Deployed at `1fade1a`;
      see [hosted verification](render.md#smooth-feedback-filtering--2027-01-02).

- [x] Make public post topic/type chips link to the filtered community feed, preserving
      existing feed filters without duplicates. Keyboard and detail-link journeys passed.
      Verification: lint, formatting, both typechecks, production build, 99 application/restart
      browser checks and 77 component checks. The first browser run exposed a date-draft
      overwrite during URL confirmation; preserving newer drafts fixed it and the full rerun passed.
      Deployed at `3b87348`; see [hosted verification](render.md#community-feedback-search-and-coherent-filter-chips--2027-01-02).

- [x] Move Search feedback to the public feed with All time/7/30/custom date filters,
      native topic/type dropdowns, automatically applied removable chips and Clear filters. Statistics now has read-only breakdowns,
      no explorer/search, and All feedback / Monthly chart defaults. Verified with lint,
      formatting, both typechecks, 122 unit, 97 integration, 95 application/restart browser
      and 77 component checks. Two initial browser assertions were corrected for dropdown
      visibility and the route announcer; the full rerun passed. Independent review found
      no actionable issues. The native-dropdown/automatic-chip correction passed lint,
      formatting, both typechecks, a production build, 97 application/restart browser
      checks and 77 component checks. Initial browser runs exposed URL-wait and frozen-clock
      test synchronization issues; those were corrected and the full rerun passed. Deployed at `3b87348`; see [hosted verification](render.md#community-feedback-search-and-coherent-filter-chips--2027-01-02).

- [x] Add shared search/topic/type/date filters above the chart, separate topic counts,
      spaced chart controls, and an explicit results-period selector. Verified locally with
      lint, formatting, both typechecks, 118 unit checks, 96 database tests, 93 application
      browser checks (including restart), and 80 component checks. Independent review findings
      on clearing drafts and early-year calendar buckets were fixed and covered. The first
      unit run overlapped Storybook output replacement; a sequential rerun passed. Two initial
      component label lookups failed; explicit accessible labels fixed them and the suite passed.
- [x] Deploy the revised Statistics and Community feedback pages, including automatic filters,
      matching chip styling and no-op activation of already-selected post chips.

- [x] Define dashboard subject groups in the [selected game package](community.md#dashboard-subject-groups), with shared delimiter parsing for counts and exploration.

- [x] Implement the approved [dashboard target](design/README.md#feedback-dashboard-target): Statistics with configurable public or CM/admin-only access, exact named-subject counts, switchable UTC bug/feedback trends, URL-backed chart choices and shared Storybook components. Domain behavior is documented in [feedback](feedback.md#feedback-dashboard).

## Game packages — deployed

- [x] Select `eqlegends` through build-time `config/game.json`; package topics own
      fields, groups, guidance and analytics. Remove template/catalog administration,
      duplicate topic projections and database catalog/join tables.
- [x] Verify guarded existing-data migration, strict game/topic/field validation,
      authoring, filtering, analytics, restart persistence and backup selection recovery.
      See [local verification](release-acceptance.md#game-packages--2026-12-21).
- [x] Deploy `cfbc33f` through the authorized [maintenance cutover](migrations.md#game-packages).
      Verify retired tables, current classifications, public reads and manager access;
      see [hosted verification](render.md#game-packages--2026-12-22).

## Feedback classification

- [x] Remove API-only content fields and their stored values, expose Items class/build, and drive forms and validation from the same definitions. See the [retirement migration](migrations.md#retired-hidden-fields).
- [x] Combine the built-in class/build and spell/ability topics, with independently optional class and spell/ability fields and a preserving [data migration](migrations.md#combined-character-topic).
- [x] Required topic and intent, optional code-owned contextual fields, public display and combined search/filtering.
- [x] Shared UI components and interactive Storybook coverage, including every topic’s fields, draft discard/recovery, keyboard use and narrow layouts.
- [x] Guarded fresh schema and explicit prototype reset/setup. The local Compose database `opine` at `127.0.0.1:5432` was reset and reseeded on 2026-12-05; no hosted database was changed.
- [x] Canonical requirements, journeys, domain/UI guidance and cutover instructions updated. See [classification rules](feedback.md#topics-and-intent) and [prototype cutover](migrations.md#classification-prototype-cutover).
- [x] Deploy classification and hidden-field retirement through `9c07787`; verify the live schema, retained records, field rejection and public reads. See [hosted verification](render.md#hidden-field-retirement--2026-12-21). Real Discord browser acceptance remains tracked below.

## Game-specific field options

- [x] Add generic single/multiple choice fields and a reusable searchable chip input; EQL supplies [16 classes and 105 zones](eqlegends-data.md). Existing stored context stays readable; unknown selections require explicit correction when editing.
- [x] Verify catalog validation, keyboard/pointer/IME behavior, pending-text protection, class/zone create-edit-reload, legacy values and dashboard punctuation. Local checks passed: 97 unit, 110 integration, 76 UI and 87 application/restart browser tests, app/Storybook types and builds, lint and formatting. Initial UI/fixture failures were fixed and the affected suites rerun. No production deployment or database rewrite performed.

## 1. Make local development reproducible

- [x] Add PostgreSQL through Docker Compose.
- [x] Wire up the server-side database connection.
- [x] Establish the Drizzle migration workflow.
- CI configuration is included in the Render deployment; retain local checks during development.

## 2. Implement authentication and permissions

- [x] Connect Better Auth to PostgreSQL and Discord.
- [x] Add sign-in, sign-out, and session handling.
- [x] Use internal Opine user IDs with linked login identities.
- [x] Establish member, community-manager, and administrator permissions.
- [x] Document how to grant the first administrator access.
- [x] Test authorization boundaries.

## 3. Build the first complete feedback flow

- [x] Add posts; tags now provide topic classification.
- [x] Implement the public feedback list and detail page.
- [x] Implement the authenticated submission form.
- [x] Establish the initial screens; the [approved visual direction](design/README.md) applied in #5a is now authoritative.
- [x] Include input validation, pagination, and useful loading and error states.
- [x] Verify the first milestone end to end, including persistence after a restart.

## 4. Add participation

- [x] Implement flat comments.
- [x] Implement adding, changing, and removing Agree / Disagree reactions.
- [x] Enforce one reaction per user per post with database constraints.
- [x] Add author editing with an Edited indicator and no retained text history.
- [x] Apply confirmed edits immediately and handle uncertain responses without automatic mutation retries; enforce post cooldowns using existing timestamps.

## 4a. Structure participation

The participation foundation and structured contributions are implemented.

- [x] Require an explicit choice of Same experience, Context or example, Different view, or Suggestion for new opinions.
- [x] Show type-specific composer guidance and display the chosen type on each contribution.
- [x] Show all opinion types together with chronological, bounded pagination; no reader controls exclude individual types.
- [x] Preserve stable contribution links and context when switching filters.
- [x] Keep Agree / Disagree visually secondary to contributing and following the outcome; preserve separate counts and existing reaction behavior.
- [x] Guard the prototype reset cutover rather than guessing how old comments map to opinions.
- [x] Test required type selection, validation, mixed-type pagination beyond the first page, direct links, and one-opinion eligibility and separate Discussion.

## 5. Make the team response and outcome explicit

- [x] Add a shared manager queue with tag/label filters, selectable sorting, and informational member-comment counts since the latest official response.
- [x] Add explicit official responses, distinct from ordinary typed contributions even when authored by a CM.
- [x] Present the proposal, an official-response indicator and latest official-response panel, then community contributions; show clearly when feedback has no official response without exposing private review progress.
- [x] Provide an independent paginated Official responses section directly above Community feedback, independent of community navigation.
- [x] Keep optional Needs action / Resolved labels and comments-since-response counts private. Support individual and bulk label changes, label filters and queue sorts; comments and publication never change labels.
- [x] Add follow/unfollow controls and notifications so players can see the outcome.
- [x] Verify the journey from typed contributions to independent private labels, official responses, and follower notifications, including the distinction between ordinary CM comments and official responses.

Opinions, Discussion and official response history are separate chronological views. See [deferred work](#deferred-and-outside-the-current-release) for excluded features.

## 5a. Apply the approved visual direction

- [x] Align the documented scope and logo with the [approved mockup](design/README.md).
- [x] Apply shared typography, colors, controls, and the enclosed-tree wordmark.
- [x] Add the O-and-tree browser favicon.
- [x] Use compact feedback rows and a search/filter toolbar.
- [x] Distinguish proposal, official response, and contributions; place response/follow controls alongside the proposal on desktop.
- [x] Keep manager tools available on demand and preserve existing workflows.
- [x] Verify isolated stories and full application journeys, with a basic narrow-screen check.

## 5b. Add author-selected tags (historical; replaced by game packages)

- [x] Add admin-defined tags and optional post assignments, with the thirteen EQ: Legends tags and optional decorative icons.
- [x] Let administrators create, rename, set or clear icons, disable, and re-enable tags.
- [x] Let authors select tags on creation and edit, with latest-save semantics and clear handling of uncertain responses; form state is not persisted.
- [x] Display tags in feedback rows and detail views using the existing visual direction.
- [x] Verify authorization, migrations, reset/seed behavior, isolated controls, and full journeys.

## 6. Add basic moderation

The original moderation milestone provided CM lock/unlock and archive actions on whole feedback posts. The schema adds two nullable timestamps on `feedback_post`: `locked_at` and `archived_at`, plus an internal [event log](events.md) shared by business operations.

- [x] Add CM lock/unlock controls and a visible Locked indicator. Locked posts remain readable; block post/comment edits, new comments, reaction changes, official publication until unlocked. Following/unfollowing and reading notifications remain available for locked posts.
- [x] Add a CM archive action that sets `archived_at`, retaining the stored post and its related records. Archiving also makes all related content inaccessible through the application.
- [x] Exclude archived posts from public lists/search, direct links, discussion/comment/response reads, outcome/reaction reads, CM review queues, notifications and unread counts. Direct links return the usual unavailable/not-found result, including for CMs. The new CM-only moderation workspace adds explicit archive inspection; restoration remains outside scope.
- [x] Reject application writes to archived posts and their content, and prevent official-response notification fanout for archived posts. Lock/unlock/archive actions themselves do not notify followers.
- [x] Keep these actions in the existing feedback review capability. Reuse post locking and ordinary transaction-taking operations to serialize content writes with lock/archive decisions; retain request-time CM authorization.
- [x] Test CM-only actions, administrator-only denial, locked write rejection and unlocking, archive visibility across all affected reads, notification suppression, persistence and preservation of stored content.
- [x] Append typed metadata for moderation and business mutations to `event_log` in the same transaction. Preserve human actor references; NULL identifies system actions. Keep the log private and without content snapshots; the moderation workspace exposes its authorized subset.

Reports, standalone official-response deletion and appeals remain deferred. Individual archival, restrictions and private moderation history are covered by the local implementation above.

## 7. Complete community configuration

Completes V1-F28. [Community configuration](community.md) documents installation files for public settings alongside existing privileged-role and tag management.

- [x] Provide documented JSON configuration for the public name and community link, and a Markdown file for community rules.
- [x] Surface that configuration in the relevant public views. Moderation-review contact and appeals UI are deferred.
- [x] Document the complete installation configuration alongside the existing role and tag commands/UI. A full settings or branding editor is not required.

## 8. Complete deployment and recovery

Covers deployment and recovery work in V1-T01, T03 and T09–T11. Final deployed checks and retention are in #10.

- [x] Document production installation, upgrades, HTTPS/proxy configuration and routine operation, building on the existing setup instructions.
- [x] Document backups of PostgreSQL and installation configuration, and the restoration procedure. Provide `pnpm backup` and `pnpm restore` using PostgreSQL's native tools.
- [x] Perform and record a successful restoration into an isolated installation, verifying content, accounts, permissions and post lock/archive state. See [restoration evidence](deployment.md#restoration-evidence). Restart persistence alone is not a restoration check.

## 9. Verify release acceptance

- [x] Complete keyboard, accessible-name, focus, contrast, error-state and non-color-only status checks against V1-U02–U05, including moderation screens and basic narrow-screen layout. Adopt the [semantic HTML and focus conventions](ui.md#accessibility).
- [x] Run the full local validation set and the [pilot walkthrough](../journeys.md#pilot-walkthrough), including moderation and configuration journeys, on the release candidate. Local browser journeys use isolated authenticated fixtures; real Discord consent remains in #10.
- [x] Record local validation, accessibility and restoration evidence against [first-release acceptance](../requirements.md#first-release-acceptance). See the [results and verification limits](release-acceptance.md). Complete the final deployed checks and retention process in #10 before a public pilot.

## 10. Complete final deployment and retention checks

Required before a public pilot. Completes the Render deployment setup, deployed checks and operator retention work, including V1-T13. See [Render deployment](render.md) for setup and deployment boundaries.

- [x] Add a reproducible application image, Render Blueprint, deployment guide and GitHub CI workflow on the `render` branch.
- [x] Apply the Render Blueprint with the connected GitHub repository and source branch `render`, enable After CI Checks Pass, and observe successful hosted CI and deployment. Verified historically at `4b11191`; see [hosted evidence](render.md#historical-hosted-verification). The subsequent review fixes deployed at `8a59191` using the agreed [breaking-change maintenance procedure](render.md#breaking-change-releases); see [rollout and backup rehearsal evidence](render.md#review-fixes-and-maintenance-rehearsal--2026-11-30).
- [x] Document the maintenance exception for changes incompatible with the live revision, preserving automatic deployment for compatible releases. See [release procedure](render.md#breaking-change-releases).
- [ ] Configure PostgreSQL recovery, retain installation secrets/configuration, rehearse restoration and verify monitoring and spending alerts before public use.
- [ ] Verify Discord sign-in, session reload and sign-out on the deployed HTTPS origin; automated provider fixtures do not replace this check.
- [ ] Verify operational error reporting does not expose credentials or archived content.
- [ ] Define and document an operator process for account deletion/anonymization requests that preserves contributions and explains attribution and retention. No self-service deletion UI is required.

## Before publishing the repository

- [x] License Opine under [MIT](../LICENSE), preserving third-party license notices.

## Topic simplification (historical)

- [x] Remove categories, category correction/history, and category configuration.
- [x] Use author-selected tags for topics and public/review-queue filtering.
- [x] Generate examples with varied tag combinations. Reset/reseed is an explicit operator action, never part of deployment.

## Planned follow-up: Updated indicator

- [ ] Show **Updated** only for signed-in users who have opened that post before, when new comments or official responses arrive afterward.
- [ ] Opening the post catches up. Never-opened posts have no badge. Post/comment edits and reactions do not trigger it.
- [ ] Keep this separate from follower notification unread state. Read tracking is not implemented yet and is not a pilot release prerequisite.

## Deferred and outside the current release

The canonical product exclusions are in [Explicitly deferred](../requirements.md#explicitly-deferred). They are possible later additions, not release prerequisites or a committed roadmap:

- Summaries, curated highlights, curator roles, nested replies and separate threads.
- Duplicate suggestions/merging, related feedback, popularity rankings and advanced queue tools.
- Reports/private report queues, contribution restoration, standalone official-response deletion, appeals/review contact and an unarchive UI.
- Additional identity providers, Discord bots/imports/cross-posting, and email/push/Discord notifications.
- Attachments, rich text, profile/branding editors, application-level exports and multi-community hosting.
- Persisted drafts/offline replay, a separate mobile redesign and self-service account deletion.

CI and the documented deployment workflow are included in the Render deployment. A historical hosted run is recorded above; the remaining deployed checks and safe rollout of subsequent schema changes remain outstanding; local checks, accessibility verification, backups and a demonstrated restoration still apply.
