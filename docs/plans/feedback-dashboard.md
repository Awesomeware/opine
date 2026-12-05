# Feedback dashboard — design proposal

Status: mockup only. No dashboard route, API, authorization change or database migration is implemented. The user requested a design for counts, trends and finding feedback about the same subject.

## Proposed experience

Add **Dashboard** beside Feedback and Review queue, using the existing charcoal/gold visual language. Desktop first, with stacked sections on narrow screens.

- A single applied date range scopes the overview, trend, subject counts and matching posts. The mock uses 5 October–29 November 2026; all numbers and posts are illustrative fixtures, never live statistics.
- Compact overview: feedback posts, bug reports (the author's `broken` intent, not confirmed bugs), and posts with a named subject. Do not equate reports with distinct defects or player population sentiment.
- A weekly/monthly bug-report bar chart. Bar activation narrows the matching-post list to that bucket and bug intent; a visible filter chip can clear it. Label truncated month boundaries and use UTC in the first version. Production should offer complete periods and mark any partial bucket explicitly.
- A ranked subject table with Zones, Items, Classes and Abilities filters. Every row shows distinct post counts and bug-report counts; clicking opens the exact matching posts below. Multiple names within a post count once per subject; subject rows cannot be summed into a total.
- An “Explore feedback” section combines a subject selection or free-text query with any feedback intent. Text search spans titles, descriptions and public contextual values, not comments or private manager notes. Search Druid across all intents to find bug reports and requests even when their primary topic is Spells and abilities. Show the matching basis: named field versus text match.
- In the mock, results expand into a reading preview. In production, title links open the existing feedback page; manager actions remain in their current workflows. Preserve filters in URLs and browser navigation.

## Honest subject counts

The author forms deliberately collect few fields. Subject leaderboards must describe **explicitly named subjects**, not claim to find every textual mention. For example, an ability report can mention a class in prose without a class field. Broad search is a separate, clearly labelled tool; do not infer that every Harm Touch report concerns Shadowknight.

Proposed first pass: case/whitespace-normalized exact names within a subject type, counting distinct non-archived posts. Preserve original display text. A zone is a zone field; an item or ability is a names entry under its stored template. Classes come from the class/class-combination field: recognize explicitly slash-delimited combinations as separate names, retain ambiguous values as entered. No automatic fuzzy merging, synonym inference, or AI classification. PoH versus Plane of Hate will remain separate until an explicit alias policy is agreed. Explain this in the interface. New inputs are optional, so show coverage (posts with named subjects).

Historical supported contextual fields remain searchable. Current post edits can change subject membership and counts in their original submission period; the dashboard is a current projection, not an immutable event-time report. Exclude archived posts and related content everywhere, include locked posts, and count by post creation time. No private review-state metrics in this first design.

## Access and boundaries

Propose dashboard access for `community-manager` OR `administrator`, matching the user's moderators/admins audience. The roles remain independent; dashboard access must not grant review actions or expose private review labels. This proposed union is new dashboard scope, not a change to existing queue permissions. Require request-scoped server authorization for every dashboard endpoint, validate inputs before access resolution, and use public content projections only. Members and anonymous callers are denied.

Future ownership: feature presentation in `layers/feedback/app/analytics/`, server read queries in `layers/feedback/server/analytics/`, browser-safe contracts in `shared/analytics/`. Reuse Button, FilterToolbar, Badge and existing feedback-row conventions. Extract generic metric summaries and accessible period charts into `layers/ui/` when implementing, and use those exact components in Storybook. The standalone mock is a design artifact, not a second production component system.

## States and implementation acceptance

- Loading skeletons retain layout; failed reads show Retry and retain applied filters. A failed refresh must label retained values as stale rather than presenting them as current.
- Zero reports shows a zero baseline, not a missing chart. Empty searches offer Clear filters. No date comparison percentage when the previous denominator is zero. Count and matching-list queries use the same normalized predicate and snapshot contract.
- Keyboard-operable bars, subject rows and filters; textual bar values and labels; visible focus; result updates announced without stealing focus. Narrow layouts stack, no horizontal page overflow. Reading preview supports Escape and returns focus to its opener.
- Verify exact count-to-list agreement, cross-intent searches, repeated names deduplication, class combinations, case/whitespace grouping, different types with identical names, UTC boundaries/partial months, historical edits, missing names, excluded archives, authorization/revocation, empty/error states and stale-response handling.
- Prefer on-demand aggregation first. Evaluate indexes with query plans before adding caches or a new subject catalog. No schema or migration requirement is decided by this mockup.

## Design review

Independent read-only review found no material design issues. One clarification was incorporated: subject categories must use explicit template/field pairs, not all fields called `names`. Zones use `encounters.zone` and `quests.zone`; items use `items.names`; abilities use `abilities.names`; classes use `classes.classes` plus historical `abilities.classes` and `items.classes` values with explicit class-combination parsing. Do not treat the economy template’s mixed craft/item/currency names as items. Broader public text remains searchable. Production implementation awaits a separate user request.

## Artifacts

- [Interactive mockup](../design/dashboard-mockup.html)
- [Desktop preview](../design/dashboard-mockup.png)

## Mockup verification

Browser checks passed for all subject-row count/list pairs, weekly and monthly bug-bar count/list pairs, broad Druid search across bug reports and requests, date-range changes, empty results, keyboard preview opening/Escape/focus return, and 375px/320px layouts without horizontal overflow. Inspected desktop and narrow screenshots. Sample total: 160 posts and 54 bug reports; Druid text search finds 37 versus 16 explicitly named class posts. All data is deterministic and illustrative. Loading, failed-read and unauthorized states are documented acceptance criteria, not simulated API states. Formatting, lint and local artifact links were checked. No application or database code changed.
