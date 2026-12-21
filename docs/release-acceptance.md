# Local release acceptance

Recorded **2026-11-21** for application revision `10b5b91`. This completes the local scope of [TODO #9](TODO.md#9-verify-release-acceptance). Final deployed checks and the operator retention process remain in [#10](TODO.md#10-complete-final-deployment-and-retention-checks). The repository is now licensed under [MIT](../LICENSE).

## Environment and validation

Node 26.7.0, pnpm 12.21.0, Nuxt 4.6.4, PostgreSQL 18, Playwright Chromium. Production and Storybook builds ran from an isolated source copy with separate dependencies/output, preserving the running development server. Database tests used disposable containers through the existing suite runner, never the development database.

| Check                                                     | Result                                                         |
| --------------------------------------------------------- | -------------------------------------------------------------- |
| `pnpm lint`, `pnpm format:check`, `git diff --check`      | Passed                                                         |
| `pnpm typecheck`, `pnpm storybook:typecheck`              | Passed                                                         |
| `pnpm test`                                               | 27 passed                                                      |
| `pnpm test:integration`                                   | 55 passed across database, authentication and feedback suites  |
| `pnpm build` and E2E suite runner (`pnpm test:e2e` steps) | 46 passed (45 application journeys and 1 restart verification) |
| `pnpm test:ui`                                            | 14 passed against the built Storybook catalog                  |
| `pnpm db:check`                                           | Passed                                                         |

## Pilot walkthrough evidence

The [pilot walkthrough](../journeys.md#pilot-walkthrough) was exercised through the production-build browser journeys and database assertions below. Authenticated browser users have real database sessions created by isolated fixtures. Discord callback integration uses controlled provider responses; this does **not** verify real Discord consent on deployed HTTPS.

| Acceptance behavior                                                           | Evidence                                                                                                                                                                                 |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Find, submit and share feedback; reload sessions and sign out                 | [Feedback journeys](../layers/feedback/tests/posts/feedback.e2e.ts), [authentication journeys](../layers/auth/tests/auth.e2e.ts)                                                         |
| Choose contribution types, filter discussions, retain direct links and react  | [Contribution journeys](../layers/feedback/tests/discussion/contribution-types.e2e.ts), [participation journeys](../layers/feedback/tests/discussion/participation.e2e.ts)               |
| CM queue, acknowledgement, explicit official response and outcome explanation | [Queue journeys](../layers/feedback/tests/review/queue.e2e.ts), [outcome journeys](../layers/feedback/tests/review/outcomes.e2e.ts)                                                      |
| Follow, receive/read notifications, identify member follow-up                 | Outcome journeys and [subscription integration](../layers/feedback/server/subscriptions/subscriptions.integration.ts)                                                                    |
| Lock, reject changes, keep following available, unlock and archive            | Outcome journeys and [outcome integration](../layers/feedback/server/review/outcomes.integration.ts); archive checks include hidden child reads, queues and alerts with retained records |
| Configured header, community link and safe Markdown rules                     | [Application smoke journeys](../tests/e2e/smoke.e2e.ts)                                                                                                                                  |
| Content, sessions, roles, moderation and inbox survive restart                | [Restart journey](../layers/feedback/tests/persistence.e2e.ts), same suite database restarted with a fresh application process                                                           |
| Backup restores records, configuration and a usable installation              | [Restoration evidence](deployment.md#restoration-evidence), plus the backup integration check rerun in this validation set                                                               |

## Accessibility findings and resolution

The implementation now follows the durable [UI accessibility conventions](ui.md#accessibility). Changes include document language and focusable main landmarks; SPA and skip-link focus; editor, moderation, sign-out and removed-row focus; required contribution choices with associated help/errors; meaningful heading levels; disclosure state; and concise loading/result announcements. Existing native controls and visible status text remain the foundation. No accessibility framework or project dependency was added.

[Application accessibility journeys](../tests/e2e/accessibility.e2e.ts) cover landmarks, keyboard navigation, validation descriptions and retained input, editor focus, filtered edits, native contribution choices, reaction/filter state, manager disclosures, lock/unlock and archive confirmation at 320px width. Existing feature and [Storybook tests](../.storybook/tests/components.ui.ts) additionally cover pagination, tags, native control keyboard behavior, status labels, official-response contrast and narrow layouts. Desktop and narrow rendered screenshots were inspected for readable wrapping and separation of proposal, official response and discussion.

A supplementary **axe-core 4.14.1** audit injected the pinned scanner into the built application from a temporary directory. It checked WCAG 2 A/AA, 2.1 A/AA, 2.2 AA and best-practice tags across 17 states: anonymous list, rules, sign-in and submission; invalid submission; member detail, post editor, invalid contribution and selected contribution type; populated inbox; CM detail, expanded publication forms (the category form has since been removed), archive confirmation, locked desktop and locked narrow views; review queue and admin tags.

The scanner reported no incomplete checks and one repeated finding: `label-content-name-mismatch` on the brand link. Manual visual review treats this as a scanner limitation: the visible **O** is SVG, followed by literal **pine**, together reading **Opine**; the accessible name is **Opine home**. There is no blanket logo exemption. The [W3C label-in-name rule](https://www.w3.org/WAI/standards-guidelines/act/rules/2ee8b8/proposed/) explains the limitation of comparing visible inner text when images contribute to the label. The meaningful accessible name and approved wordmark were retained; all other audited checks passed.

Measured shared color pairs met the relevant contrast thresholds (ratios below rounded down):

| Rendered token pair                                      | Contrast         |
| -------------------------------------------------------- | ---------------- |
| Body text / page                                         | 15.73:1          |
| Muted text / page or panel                               | At least 7.77:1  |
| Error text / panel                                       | 10.13:1          |
| Control text / control                                   | 14.86:1          |
| Control border / control or page                         | At least 4.22:1  |
| Primary action text / darker action color                | 8.33:1           |
| Status badges and official text / respective backgrounds | At least 8.77:1  |
| Focus outline / page or panel                            | At least 11.32:1 |

These are scoped local results, not a WCAG certification. Keyboard tests, DOM/accessible-name assertions, rendered audits and visual inspection do not replace hands-on testing with screen readers or voice-control software. Those assistive-technology combinations were not exercised here. Repeat the relevant checks when changing controls, navigation, theme tokens or installation rules; the real deployment checks in #10 still gate a public pilot.

## Theme refinement follow-up

The approved gold/cyan and Source Sans 3 / Source Serif 4 refinement was verified
on **2026-11-21**, after revision `7eb5409`. The contrast table above records the
original acceptance palette; the updated palette is checked directly from computed
semantic tokens in [Storybook tests](../.storybook/tests/components.ui.ts).

Lint, formatting, both typechecks, production and Storybook builds passed, along
with 29 unit tests, 16 component tests and all 46 application/restart journeys.
The new component checks verify actual font loading and shared font inheritance,
4.5:1 text contrast and 3:1 control/focus contrast. Existing application journeys
also verify official-response text contrast, keyboard focus and narrow reflow.
Desktop and narrow screenshots of populated discussions and official responses
were inspected. This follow-up used isolated build outputs and disposable test
databases; the development server and database were preserved. The earlier
supplementary axe audit was not repeated for this styling pass.

## Classification implementation — 2026-12-05

The topic/intent feature was verified locally with lightweight validation tests, isolated database integration (including catalog races, fresh-schema guards, reset and backup/restore), production application browser journeys and restart persistence, and isolated Storybook checks. Application journeys cover combined topic/intent/context search, required classification, explicit discard/cancel, administration and role boundaries. Component checks exercise shared grouped choices, bounded text entries, saved-template privacy guidance and all eighteen detail templates at narrow width.

Initial verification exposed a controlled-radio cancellation defect, which was fixed and passed the repeated browser/component checks. Stale test expectations for expanded configuration and required topic associations were updated to reflect the new contracts. Desktop and 320px screenshots were inspected; no horizontal page overflow was found. This is local implementation evidence, not hosted release acceptance or an approved visual regression baseline.

The local Compose `opine` database at `127.0.0.1:5432` was explicitly reset and seeded for hands-on review. No hosted reset, deployment or Discord consent verification was performed. See [remaining release checks](TODO.md#10-complete-final-deployment-and-retention-checks).

## Production classification and dashboard cutover — 2026-12-05

Deployed `2ece0f6aca576516134583af28f8b59a819c1e86` to the Opine Render service, replacing `27a10d61aeadf639ffc727347ef4eb035b4bd651`. [GitHub CI](https://github.com/Awesomeware/opine/actions/runs/47535088862) passed all checks, including migration history, integration/browser/component suites and the deployment-image smoke test. Render deployment `dep-dca2mqk9v7es73fb57j0` completed its migrations and reached `live`.

The owner explicitly authorized clearing existing live feedback. Before pushing, maintenance returned HTTP 503, database activity showed no active application transactions, and Render export `dpg-dc0uknff3r2c73b0gp2g-a/2026-12-05T15:12Z` completed. A private local copy and revision record were retained. The nine feedback tables and feedback-related events were cleared in one transaction without `CASCADE`; fingerprints confirmed all authentication tables were unchanged. Role audit events were retained. This was a targeted feedback cutover, not the general database reset command.

Before reopening traffic, private HTTP checks confirmed health/readiness, public post/topic reads, authorized dashboard and review reads, and HTTP 401 for anonymous dashboard/review requests. Database checks confirmed 5 accounts, 3 role grants, 0 feedback posts and 18 default topics. Examples were not seeded. After disabling maintenance, public HTTPS health/readiness and feedback/topic reads returned JSON with HTTP 200, the dashboard page loaded, and anonymous analytics returned HTTP 401.

These checks used an existing authorized session. They do not establish a fresh Discord consent round trip, a production browser interaction audit, or restoration of this backup. Those checks remain separate release acceptance work.

## Forest theme — 2026-12-17

This earlier palette was superseded by the copper/aquamarine refinement below.
It used pine-green surfaces, needle-green primary actions,
resin-gold brand/focus accents and warm ivory text. The [visual direction](design/README.md#copper-aquamarine-palette-and-icon-intent)
owns the palette and icon rules; older screenshots and contrast tables above are
historical. Source Sans 3 and Source Serif 4 remain self-hosted.

Computed-token checks cover normal and muted text, links, error text, official and
selected surfaces, control boundaries, focus, primary actions and illustrated
icons. Representative ratios are body/page 14.70:1, muted/hover 5.92:1,
link/hover 6.14:1, control-border/hover 3.38:1, primary-action text 9.96:1,
and official heading/background 7.73:1. Decorative burgundy book and ochre bulb
fills have brighter outlines; both reaction thumbs retain neutral text color.

Desktop and 375px theme previews and application list/detail screenshots were
inspected for readable typography, icon separation and wrapping. Lint, formatting,
application and Storybook types, 63 unit tests and 52 component tests passed.
The first application run exposed a rapid opinion-filter input race: consecutive
changes could read the old route selection before navigation committed. A small
pending-selection buffer and deterministic rapid-input/history regression fixed it;
the complete rerun passed all 70 application, demo-login and restart journeys.
Production and Storybook builds passed. Independent design and implementation
reviews found no remaining actionable issues. No hosted deployment, live data change or
repeat of the earlier supplementary axe audit is implied.

## Copper aquamarine refinement — 2026-12-17

The approved adaptation of Figma scheme #14 replaces the green page and badge
fills with neutral dark gray. Terracotta primary actions contrast with aquamarine
links/selection; outlined secondary buttons stay neutral. The logo and favicon
share a pale copper-gold ring and aquamarine tree. Existing illustrated icon
colors and self-hosted fonts remain. [Visual direction](design/README.md#copper-aquamarine-palette-and-icon-intent)
owns the palette and roles.

Lint, formatting, application and Storybook typechecks/builds, 52 component checks
and all 70 application/demo/restart journeys passed. The formatting check initially
flagged the renamed screenshot test; formatting it resolved that check. Rendered
desktop and 375px previews and a populated application queue were inspected.
Computed contrast includes body/page 15.11:1, muted/hover 6.53:1, links/hover 5.92:1,
primary-button text 5.68:1 and control-border/hover 4.14:1. These verify readability;
visual hierarchy is also assessed in the rendered page. No server behavior, data,
or deployment changed.

## Game packages — 2026-12-21

Local implementation replaces the mutable topic/template catalog with the selected
`eqlegends` package. Shared definitions drive API validation, forms, display,
filters and analytics. Migration `0022_game_packages` removes retired tables,
metadata and topic-administration events while preserving feedback and participation;
custom assignments or unexpected stored templates fail atomically. No production
database, deployment or Git remote was changed during this work.

Verification used Node 26.7.0, pnpm 12.21.0 and disposable PostgreSQL 18 suite
containers. All final checks passed:

| Check                                                     | Result                                                                              |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Lint, formatting, application/test types, Storybook types | Passed                                                                              |
| Lightweight tests                                         | 72 passed                                                                           |
| Database suites                                           | 120 passed (39 database, 6 authentication, 75 feedback)                             |
| Production build and browser journeys                     | 85 passed (83 application, 1 local demo, 1 restart)                                 |
| Storybook build and component journeys                    | 63 passed                                                                           |
| Migration history and atomic upgrade rejection            | Passed                                                                              |
| Deployment image build and isolated smoke                 | Passed; migrations twice, seed, readiness, package classifications, retired API 404 |
| Changed documentation links and diff whitespace           | Passed                                                                              |

Initial verification exposed outdated fixtures: formerly unique catalog topics
now shared package topics, labels now include built-in icons, and backup fixtures
needed the game selection file. These were corrected without weakening filtering,
classification or persistence assertions. The removed-endpoint check also exposed
Nuxt's SPA fallback returning HTML 200 for unknown API URLs; a generic JSON 404
handler now covers unknown API paths while existing and authentication routes retain
precedence. Full browser/restart verification passed after those fixes.

Independent design and implementation reviews are complete. The implementation
review identified missing game-selection backup coverage; backup/restore scripts,
fixtures and recovery documentation now retain the selection and explain rebuilding
with it. The database recovery test passed after the fix. There are no remaining
review findings. Real hosted behavior and Discord provider acceptance remain outside
this local verification; the incompatible production cutover requires separate authorization.

## Game-package test cleanup — 2026-12-21

Removed 15 tests that stopped at retired category/catalog/template schemas,
including the standalone combined-topic and hidden-field migration suites.
The deployed-schema-to-game-package upgrade checks remain, including atomic
rejection, archived feedback, data retirement and complete migration-history
reapplication. Required classification constraints are now checked on the current
schema. Committed migrations are unchanged.

Classification tests now derive allowed and inapplicable fields from the selected
game package rather than maintaining a historical field blacklist. HTTP checks
cover current create/edit and query contracts; fixture names describe topics.

All checks passed: 72 lightweight tests, 105 integration tests (28 database,
6 authentication, 71 feedback), 85 application/demo/restart journeys, and 63
component journeys. Lint, formatting, application/test and Storybook typechecks,
production and Storybook builds also passed. This follow-up changes tests and
documentation only; no push or deployment was performed.
