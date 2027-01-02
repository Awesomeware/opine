# UI development

Reusable presentation lives in the local Nuxt layer at `layers/ui/`. Nuxt layers explicitly support component libraries; we use that existing application structure rather than introducing a separate workspace package. Product components stay in their owning feature layer. See [Architecture](architecture.md).

## Develop components in isolation

```sh
pnpm storybook
```

Open <http://localhost:6006>. Storybook renders the same Vue components used by the application, with deterministic example data. It does not start Nuxt, authenticate users, or connect to PostgreSQL.

```sh
pnpm storybook:build
pnpm storybook:typecheck
pnpm test:ui
```

The commands build a static catalog in ignored `storybook-static/`, check stories independently of Nuxt's generated types, and build the catalog before running Playwright component checks against its own server. Install Chromium once with `pnpm exec playwright install chromium`. The existing database-backed `pnpm test:e2e` journeys still verify how the controls behave inside the application.

Storybook uses `@storybook/vue3-vite`. This is sufficient for ordinary Vue presentation components and keeps their environment independent of Nuxt. Import Vue functions and child components explicitly in storyable components instead of depending on Nuxt auto-imports. Components needing routing, session state, or API access should keep that integration in their page/container and pass display data and callbacks to the presentation component. If a future story truly needs the Nuxt runtime, add and verify the Nuxt-aware Storybook integration for that case.

### Feedback list scrolling

The public feed uses the full-width Search feedback panel above results. On layouts
with sufficient viewport space, the heading and measured filter panel stay visible and
results scroll below them. Short/narrow layouts allow normal document scrolling so the
expanded date controls and filter options remain reachable. Sticky surfaces have opaque
backgrounds, and result scroll targets leave room for the visible controls.

### Feedback list metadata

Feedback rows show title, rounded topic/intent badges, labelled optional fields,
then the excerpt, author/date and participation counts. On the public feed and post
details, topic/intent badges are keyboard-accessible filter links. Feed links add to
existing filters without duplicates; detail links open the filtered feed. Applied search
filters reuse the same pill badge styles, labels and topic icons, with a removal mark.
Interactive badges keep their appearance on hover, using the pointer cursor; keyboard focus
retains its visible outline. Application containers supply `NuxtLink` as the badge
link component; standalone classification stories retain ordinary anchors. Filter
changes keep the search panel and existing rows mounted, using a local busy indicator
instead of replacing the list. Retained rows after errors are explicitly described as
previous results, with Retry; stale pagination remains disabled. Optional fields retain
chip padding without visible borders. Populated Class/build and Zone fields come
first; the remaining fields keep their game-package order. Long values wrap, and
empty fields take no space. Full post details retain their longer field labels.

Storybook → **Feedback / PostRow / Metadata explorations / Rounded tags first**
uses the production row. Earlier Labelled line, Field chips, Detail columns and
Borderless field chips stories remain comparison prototypes. Narrow and Edge
cases stories include missing fields and longer lists; select `tags-first` in
the variant control to check the adopted layout. Fixtures use illustrative
excerpts and make no database requests.

## Ownership

```text
layers/ui/
  nuxt.config.ts
  app/assets/css/
    tokens.css
    base.css
  app/components/
    Button.vue
    Button.stories.ts
    Badge.vue
    Badge.stories.ts
    Notice.vue
    Notice.stories.ts
    Brand.vue
    Brand.stories.ts
    Icon.vue
    Icon.stories.ts
    FilterToolbar.vue
    FilterToolbar.stories.ts
    MultiSelectFilter.vue
    MultiSelectFilter.stories.ts
layers/feedback/app/
  components/
    FeedbackText.vue
    FeedbackText.stories.ts
  posts/components/
    FeedbackPostRow.vue
    FeedbackPostRow.stories.ts
    FeedbackClassificationForm.vue
    FeedbackClassificationForm.stories.ts
  discussion/components/
    FeedbackContributionType.vue
    FeedbackContributionType.stories.ts
  review/components/
    FeedbackOfficialResponse.vue
    FeedbackOfficialResponse.stories.ts
    FeedbackStatusBadge.vue
    FeedbackStatusBadge.stories.ts
    FeedbackReviewFilters.vue
    FeedbackReviewFilters.stories.ts
.storybook/
  main.ts
  preview.ts
```

- **Tokens:** centralize semantic colors, fonts, spacing, and radii in `tokens.css`. Both Nuxt and Storybook load this file. Prefer a meaning such as `--color-text-muted` over repeating a raw color in multiple components.
- **Defaults:** keep reset, document typography, link/focus behavior, and native control inheritance in `base.css`. Avoid product-specific selectors and broad visual rules that turn every element into the same widget.
- **Components:** put internal visual rules and responsive behavior in the component's `<style scoped>`. Use props for supported variants, slots for content, and events for interactions. Preserve native attributes and accessible semantics. Parents own placement and spacing between components; avoid styling a child's internals with descendant selectors or `:deep()`.
- **Features:** feedback-specific labels, contribution types, official responses, API calls, and permissions belong to the feedback layer. Generic UI must not import them. Extract shared UI when there is concrete reuse.

Native checkbox/radio controls have their own restrained defaults; full-width text-field rules must not apply to them. Contribution selectors may keep their intentional overlay styling local.

Use `<Button hover-highlight>` for the same subtle background hover treatment
used by quiet actions and discussion filters; it does not change text or border emphasis.
Native radio labels can reuse its `ui-hover-highlight` class, as contribution types
do, without replacing radio semantics with buttons. The treatment uses shared theme
tokens, applies only on hover-capable devices, and leaves checked or disabled radio
choices unchanged. Keyboard focus remains a separate visible outline.

Scoped styles prevent a component's selectors from leaking outward, but global CSS and inherited properties can still affect it. Keep global defaults restrained and load exactly the same foundations in Storybook and Nuxt.

## Theme foundations

Colors live in two complete, independent palettes:
`layers/ui/app/assets/css/themes/light.css` and `themes/dark.css`. Each defines all
of its own `--light-color-*` or `--dark-color-*` values; aliases may refer only to
that same palette. Neither palette inherits from the other. Shared `tokens.css`
maps semantic `--color-*` roles to the active palette using CSS `light-dark()` and
owns common font families, weights, spacing and radii. Components consume the
semantic roles through scoped styles; `base.css` applies document defaults.

The header's Appearance selector offers System (default), Light and Dark. CSS
`color-scheme` follows device changes in System mode and styles native controls.
Explicit choices override the device. `opine-appearance` stores only the enum in a
host-only, one-year cookie (`Path=/`, `SameSite=Lax`, `Secure` on HTTPS). It is
JavaScript-readable because this is a client-rendered SPA; no account or database
setting is involved. `public/appearance.js` runs synchronously in the head to apply
the validated cookie before app startup; missing, invalid or blocked cookies use
System. `AppearanceControl` applies subsequent selections even when cookie writes
are blocked. No cross-tab synchronization is promised.

`AppearanceSelect` is the runtime-independent native select; the root application
owns persistence. Storybook's Appearance toolbar previews either palette. Browser
checks cover both themes' contrast, complete token sets and independent overrides,
as well as cookie persistence, system changes, keyboard selection and pre-app setup.

- `--color-primary` is orange in dark mode and a deeper orange in light mode. Primary-action tokens supply contrasting labels, borders and hover colors for each palette.
- `--color-secondary` is readable aquamarine; `--color-accent` derives from it for links and selected controls. Selection uses a restrained blue-gray tint.
- `--color-brand` makes the dark logo ring match primary actions; dark keyboard focus and private review emphasis retain pale copper-gold. Light mode uses deep olive for these roles. The logo tree uses its own `--color-brand-tree` green, independent of navigation accents.
- `--color-official` and its background provide a labelled cool treatment for team responses. Keep ordinary reactions neutral.
- Dark backgrounds, panels and controls use neutral grays; ordinary badges use deep pine. Use text/muted-text tokens for readable hierarchy, and control-border/focus tokens for interactive boundaries. Exact palette values and design intent live in [visual direction](design/README.md#copper-aquamarine-palette-and-icon-intent).
- `--font-body` uses Source Sans 3; `--font-heading` uses Source Serif 4. Normal, semibold and bold weight tokens provide hierarchy without adding unrelated colors. Variable upright and italic WOFF2 files and their licenses live in [the fonts directory](../layers/ui/app/assets/fonts/README.md). Both builds bundle these local assets; no font service or runtime download dependency is needed.

Use semantic tokens instead of copying palette values into components. The standalone
favicon cannot inherit page CSS, so keep its two colors aligned when changing the theme.
`Icon` inherits text color by default, including inside primary buttons. Set `illustrated` for expressive content symbols: bulb (yellow), book (burgundy/rose), experience bubble (sage), discussion bubbles (blue), and scales (lavender). Their colors come from `--color-icon-*` tokens; do not color utility icons or thumbs to imply a positive/negative judgement. Feedback owns the mapping from contribution type to glyph. Keep visible labels and selected/focus states independent of illustration colors.

Storybook checks that the fonts actually load and that semantic text, control and focus
color pairs meet the contrast thresholds below.

## Components

Buttons, status badges, and notices now use `Button`, `Badge`, and `Notice` in the application. `Button` defaults to `type="button"`; form actions must explicitly use `type="submit"`. Set `busy` for an operation in progress and `disabled` for an unavailable action. Use `Notice` for page and operation errors, form-level error summaries, and actionable warnings; keep input-specific validation messages beside their controls with their existing `aria-describedby` associations. Use `as="div"` when a notice contains block elements such as paragraphs or headings. Keep error conditions, message selection, and retry actions in the caller. A notice does not announce itself automatically: its caller chooses `role="status"` or `role="alert"` when appropriate.

The [approved visual direction](design/README.md) now drives the shared theme, application shell, feedback list, and discussion. `Brand` owns the SVG wordmark; `Icon` provides the small decorative symbols used by actions and contribution types. `Button` supports primary, quiet, and underline-style filter variants; filter buttons retain `aria-pressed` rather than claiming tab semantics. `FeedbackResponseIndicator` presents the public Official response link without exposing internal review state.

`FilterToolbar` is a native form used by the manager queue and shared filter stories. Its default slot holds `.field` wrappers (`.field--wide` for search), with `actions` and optional `help` slots. It owns padding and responsive layout, prevents native navigation, and emits `submit`; callers own control labels, values and applying filters. `FeedbackReviewFilters` supplies the domain-specific label filters and sorting controls without API or authentication dependencies. Both have interactive stories.

The public feed and header share a 1440px desktop shell. The feed's full-width filter panel uses a responsive grid for search, date range, topics and feedback types, and a Clear filters action. Native Topic and Feedback type dropdowns use the former Statistics styling and add selections immediately as removable chips, resetting for another choice. Date changes apply when valid; search updates after a short typing pause or Enter. There is no Apply button. Older multi-value links retain one removable chip per value. Manager filters keep their compact presentation.

`MultiSelectFilter` supplies the compact topic and intent filters in the manager queue. `FeedbackDiscoveryFilters` composes those controls with text search for manager filters and shared stories. A native disclosure contains labeled checkboxes, a selection count, matching help and a clear action. Escape and clearing close it and restore focus to its summary; moving focus or clicking outside dismisses it. Selection remains a draft until the enclosing toolbar is applied; an empty selection means all topics, and multiple selections match any selected topic. Topic options come from the selected game package. Stories cover multiple, empty and unknown selections.

`SnippetPresentation` renders plain-text previews in the feed, manager queue and dashboard. It preserves line breaks, collapses blank-line runs to a single break, wraps long URLs and limits previews to three lines. Callers own typography and spacing; stored content is unchanged.

`FeedbackPostRow` is shared by the feed and manager queue, with a three-line excerpt, topic and intent, author/date metadata and an Official response link and separate Locked badge. `FeedbackPostRow` and `FeedbackOfficialResponse` render from props. Their link slots let the application provide `NuxtLink` while standalone stories use ordinary anchors. Preserve client-side navigation when using these components in Nuxt so local editor and pagination state survives. `FeedbackOutcome` composes its proposal slot, response/follow sidebar, latest response, and manager disclosures; `FeedbackReactions` owns the reaction controls and pending state near the proposal.

Root `app/assets/css/main.css` owns application page/form layout. Shared native form controls, field help/errors, and button foundations belong to the UI layer and load in both Nuxt and Storybook. Shell and feature presentation stays scoped to its owner. Do not load the application stylesheet in Storybook to hide an undeclared component dependency.

`Badge` supports the default rounded shape and `shape="pill"`, with an optional plain-text `icon` (usually an emoji). Icons are decorative and hidden from assistive technology; the slot supplies the visible, accessible label. The component owns badge spacing, borders and colors using shared theme tokens. Storybook includes status tones, a text-only pill and a pill with an icon.

`GroupedChoice` is a feature-independent native radio group with optional text search, display groups, descriptions, associated errors, and controlled-selection reconciliation. Searchable choices have a bounded scroll area with a persistent enclosing border. Optional collapsible groups use keyboard-accessible heading buttons, start closed unless they contain the selection, and reveal matching groups during search. Clearing search restores the browsing expansion state. The compact variant arranges labeled radios in a responsive grid and shows guidance for the selected choice below; feedback uses it for “What is the nature of the feedback?”. `TextEntries` manages a bounded list of free-text entries and restores focus after additions/removals. Both have isolated interactive stories and are reused by `FeedbackClassificationForm`; no game catalogs or feature/API dependencies belong in these primitives.

`FeedbackClassificationForm` renders required topic/intent and a minimal set of optional identifying fields. It omits secondary classifications and diagnostic disclosures; the main feedback text carries explanations. API and forms share the same writable detail definitions. Suggested-improvement and related-topic fields do not exist. It confirms removal of populated incompatible fields, preserves compatible draft input, and restores focus after confirming/cancelling. `FeedbackClassification` renders primary topic and intent with compact subjects on rows and populated labeled details on the post. The form and display components have standalone stories using the production components.

## Compact lists and action menus

Shared component names have no `Ui` prefix. Reuse `Button`, `Badge`, and `Icon`; `IconButton` wraps `Button` with a required accessible `label` and a decorative icon slot. It forwards native button attributes, supports disabled/busy states, and exposes `focus()`.

`Checkbox` is a native checkbox with boolean `v-model`, a required `label`, `hideLabel`, `indeterminate`, and `disabled` props. Native input attributes such as `name`, `value`, and `aria-describedby` reach the input. `hideLabel` visually hides the label without removing its accessible name. The parent calculates select-all state and clears `indeterminate` after user input. The component exposes `focus()`.

`Menu` composes action items through its default slot. Use `MenuItem` with `@select` and optional `disabled`, and `MenuSeparator` between groups. The default trigger is an ellipsis `IconButton`; supply a resource-specific `label` when several menus appear on a page. For a custom trigger, bind the scoped slot's `props` to one native button or a component that forwards native button attributes and events:

```vue
<Menu>
  <template #trigger="{ props }">
    <IconButton v-bind="props" label="Actions for this item">
      <Icon name="ellipsis" />
    </IconButton>
  </template>

  <MenuItem @select="rename">Rename</MenuItem>
  <MenuItem disabled>Duplicate</MenuItem>
  <MenuSeparator />
  <MenuItem @select="archive">Archive</MenuItem>
</Menu>
```

The menu follows the [menu-button keyboard pattern](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/): Enter/Space opens it, arrows navigate, Home/End jump, a printable character finds the next matching item, Escape returns to the trigger, and Tab leaves in normal document order. Disabled items remain focusable but cannot activate. Outside clicks/focus dismiss the menu without stealing focus from another control. Selection closes the menu and restores trigger focus **before** emitting, so the caller can deliberately move focus elsewhere. Menus are teleported to the document body and positioned within the viewport, including inside clipped list containers. This is a flat action menu with nested Vue children, not hierarchical submenus or a right-click context-menu system.

`ListPanel` renders a titled section and semantic `ul`, with optional description and `toolbar`, `footer`, `empty`, and `loading` slots. Its default slot contains `ListRow` children. Set `empty` explicitly; `loading` can display progress while retaining existing rows. `headingLevel` defaults to 2. Its exposed `focus()` moves focus to the panel after an action removes the focused row. `ListRow` renders an `li` with `selection`, `title`, `badges`, `metadata`, and `actions` slots; `selected` changes its visual treatment. Supply a real link in the title slot and a labeled checkbox in selection. Neither the row nor the panel handles navigation, fetching, or selection itself.

`SelectionToolbar` displays `count`, an `actions` slot, and a clear-selection button emitting `clear`. Its `disabled` prop affects that clear button; callers also disable their slotted actions when needed. The caller decides when the toolbar appears and restores focus to a stable control if clearing selection removes it. The composed `ListPanel` story demonstrates selection, mixed select-all state, per-row menus, and bulk actions entirely with local state. Product review states and comment-count meanings belong in feature components, not these primitives.

The review queue composes these primitives in `FeedbackReviewQueue` and `FeedbackReviewRow`. Row menus apply review states immediately; the selection toolbar appears only while rows are selected. Keep manager-only state and comment counts in that feature, and preserve title/response navigation through the row slots.

## Accessibility

Use native HTML first. Follow the [W3C page structure](https://www.w3.org/WAI/tutorials/page-structure/regions/) and [forms guidance](https://www.w3.org/WAI/tutorials/forms/labels/):

- Each page has one `<main id="main-content" tabindex="-1">`, a descriptive title, and an `h1`. Keep heading levels meaningful within sections. The shell owns the header, footer, labeled navigation, English document language and first-focusable skip link. Use real links for navigation and buttons for actions; never make a clickable `div` imitate a button.
- Use explicit labels, native `required` attributes, and `fieldset`/`legend` for related choices. Associate help and errors through `aria-describedby`; set `aria-invalid` when validation fails. Keep entered values after validation errors and focus the error summary or invalid field. Custom validation forms use `novalidate` so the application can present its complete error summary.
- Keep native keyboard behavior and visible focus. Do not add positive `tabindex` values. Open inline editors at their primary input and return focus when they close. If a refreshed list removes the focused row, move focus to a stable nearby heading or filter. `Button` and `Notice` expose `focus()` for this purpose; components own focus, not API composables.
- On a pathname change, focus the new main content after rendering. The main container is a navigation target without a page-sized outline; controls, skip links and error summaries retain visible focus. Query/filter changes retain focus on the initiating control. Keep `NuxtRouteAnnouncer` for page-title announcements; it does not move focus. See [Nuxt accessibility](https://nuxt.com/docs/4.x/guide/best-practices/accessibility).
- Prefer native `details`/`summary` for disclosures. Custom disclosure buttons expose `aria-expanded` and `aria-controls`. Permanent bans use a confirmation dialog with focus restoration on cancellation; deletion and timeouts apply without a confirmation dialog.
- Use `role="status"` for concise asynchronous progress/results and `role="alert"` for errors requiring attention. Do not make whole discussions live regions. Keep visual labels for status, official responses and selected actions; color and decorative icons alone cannot convey those states. Filter/reaction buttons use `aria-pressed`; native radios and checkboxes expose their own state.
- Check normal text at 4.5:1 contrast, essential control boundaries and focus indicators at 3:1 against adjacent colors. Decorative separators need not identify a control. Preserve simple reflow without page-level horizontal scrolling at narrow widths. See [text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

Use existing Storybook controls and application Playwright journeys to verify semantics and keyboard behavior. Automated audits supplement those checks; they do not establish usability with every screen reader or certify WCAG conformance. Record scope and manual interpretations in [release acceptance](release-acceptance.md).

## Vue component readability

Separate imports, props/events, related state, effects, and functions with blank lines. Keep dependent state close to its use rather than enforcing a rigid file-wide ordering. Use braces around nested control flow, named event handlers for coordination, and short intent comments where the reason is not evident from the code. Reusable composables document their lifetime and guarantees.

Complex forms and asynchronous workflows belong in capability-local composables under `app/<capability>/composables`. Components, API calls, and pure form helpers live alongside them in that capability; common request/write/error utilities remain shared within the feedback layer. The component renders state, manages focus, and emits events. Small typed API modules own URLs, methods, and request/response shapes; plain helpers own stateless input conversion. Keep simple `useFetch` reads local when extraction adds no clarity. An ordinary `$fetch` mutation is appropriate inside the operation's API function; automatic refetch must not replay a write.

Use the feedback request-scope helper for manual reads: a new request supersedes the previous result, and disposal invalidates all callbacks. Give independent reads separate scopes and independent operations separate busy/error state. Keep successful writes distinct from failed refreshes. Apply confirmed mutation results, directly to the saved baseline. Refresh parent lists once; a failed list refresh must not block subsequent edits or require a special saved-state recovery flow. Post/account identity is fixed for a mounted workflow; callers key components by identity or explicitly recreate that workflow when it changes.

Keep form input in memory for the current mount. Do not generate request keys or retry mutations automatically. After an uncertain response, tell the user to check saved content before submitting again. Do not save drafts or pending requests in browser storage or restore older browser state. Reloading, leaving a form, cancellation, and account changes may discard unsaved input. Same-page failures retain entered text. API DTOs come from shared contracts, with explicit form conversions.

Vue templates use Oxfmt's whitespace-insensitive layout so nested elements remain readable. `FeedbackText.vue` is deliberately excluded: its adjacent link/text segments must preserve the user's exact whitespace. The component test checks the full text content to protect this exception. Review rendered spacing when changing templates with inline text.

### Client-side navigation and refreshes

Use `NuxtLink` or Nuxt/Vue router navigation for internal destinations. Prefer Vue reactive
state and Nuxt data fetching to update the affected components in place. Reserve full-document
navigation for flows that require it, such as leaving the application or an authentication handoff.
Do not key a whole page by `route.fullPath` merely to refresh query-dependent data; use stable
component identities and watch the relevant normalized state instead.

Separate initial loading from background refreshes. Where existing results remain useful, keep
them mounted while fetching replacements, with a local busy indicator and explicit refresh errors.
Preserve focus and unaffected UI state. Cancel or ignore superseded reads, prevent stale pagination
from appending to a newer result set, and avoid requests for unchanged selections. Verify rapid
changes as well as a single successful update; framework request deduplication alone does not
establish that the latest selection takes effect promptly.

### Shareable page state

Use URL query arguments for applied filters, tabs, sorting, drill-down targets and pagination.
The route is the source of truth: opening a copied link, reloading and using Back/Forward must
restore the controls and their results. Keep unsaved form input, search drafts and open menus local.

Keep the implementation explicit and small:

- A browser-safe typed parser supplies defaults and validates query values; a matching serializer
  writes supported arguments and omits defaults. Colocate these with the feature and test round trips.
- The page/container derives applied state from the route and passes it to presentation components.
  Controls emit changes; one update function writes the next query. Preserve other tabs' state,
  merge rapid changes against the latest intended query, and reset only affected pagination.
- Push intentional state changes so Back/Forward works; replace malformed/noncanonical URLs without
  creating history loops. Do not fetch invalid query values or silently turn repeated booleans on.
- Watch normalized applied state to fetch the current view. Invalidate superseded reads and keep
  focus on the initiating control. A URL change never replays a mutation.
- Use stable IDs for drill-downs. Resolve labels from authorized data; do not copy private notes or
  fetched titles into query arguments. URL arguments never grant access to data.

Use the moderation query helper/workspace and analytics container as concrete examples. Prefer
plain typed functions and ordinary router navigation over a generic filter framework or a second
persistent client store. Existing pages can adopt this pattern when their view-state behavior changes.

## Stories and checks

Colocate `*.stories.ts` with components. Nuxt discovers only Vue component files in these layers; stories are development inputs and must not enter the production component registry. Use stable, realistic fixtures and explicit examples for relevant states such as disabled, busy, error, long content, and narrow layouts. Keep server factories and real account data out of stories.

The catalog includes shared controls, the brand and icons, status tones, feedback rows, official responses, interactive contribution and topic selection, quiet topic labels, and safe feedback text rendering. Playwright checks component behavior without a database. Storybook stories alone are not screenshot regression tests; approved screenshot baselines and their update workflow remain a separate future addition. The full application E2E suite continues to cover authentication, submission, participation, and official workflows.

References: [Nuxt layers](https://nuxt.com/docs/4.x/getting-started/layers), [Vue scoped CSS](https://vuejs.org/api/sfc-css-features.html), [Storybook for Vue/Vite](https://storybook.js.org/docs/get-started/frameworks/vue3-vite/).

### Classification components

`GroupedChoice` is a generic native radio fieldset with optional search, group headings, descriptions and errors. `TextEntries` is a generic bounded list of free-text inputs with add/remove controls; it never queries a name catalog. Both live in `layers/ui`, use props/models and native keyboard semantics, and have isolated interactive stories.

`OptionInput` is a generic searchable combobox with removable chips. Callers supply
options, single/multiple mode, a selection limit, a string-array model, label,
disabled state and optional error. It contains no game data, network calls or
feature dependencies. Suggestions filter case-insensitively; duplicate selections
are prevented. Arrow keys move the active suggestion; Enter selects the active suggestion, or the first match when none has been highlighted. With suggestions closed, Enter commits only an exact match. Tab/blur commits only exact matches. Escape closes suggestions without
losing text; Backspace in an empty input removes the last chip. Single selections
can be replaced. IME composition does not commit. Removal returns focus to the
input. Unknown existing values remain visibly unavailable and removable.

The component emits `pending` for unfinished text and `invalid` for unsupported,
repeated or excessive saved selections. The feature form aggregates these events
to block submission. While text is pending, topic/intent switching is disabled with
an explanation so changing fields cannot lose the search. Select or clear the text
to continue. Unknown saved selections still permit topic changes through the normal
discard interaction. Exact full names become chips on Enter, Tab or blur rather
than during typing, so one option's name can be a prefix of another's.

`FeedbackClassificationForm` composes these controls with the selected game’s topic fields, intent guidance and explicit discard confirmation. Its controls and public display resolve the same topic definition used by API validation. There are no catalog requests, disabled-topic states, template references or topic-admin controls. `FeedbackClassification` renders populated public details. `FeedbackDiscoveryFilters` supplies manager filters and classification-filter stories. The public feed uses `FeedbackSearchFilters` for automatically applied native dropdown selections and removable chips.

## Analytics presentation

The feedback dashboard separates its Nuxt route/request container from its storyable presentation. Generic metric summaries and accessible period bar charts belong to `layers/ui/` and use the same components in production and Storybook. Statistics renders chart bars as noninteractive labelled figures; color and height alone never convey the data. The generic chart retains an optional interactive mode for other consumers. Chart switches and subject-category tabs retain keyboard focus; zero values and narrow layouts remain readable. The [approved dashboard target](design/README.md#feedback-dashboard-target) defines layout; [domain rules](feedback.md#feedback-dashboard) define filters and counting.

### Participation spaces

Feedback pages default to Opinions. A single navigation row distinguishes Opinions and Discussion. All four opinion types appear together in chronological order, without type-filter controls. A separate Discussion composer has no opinion type choice. Post authors receive a Discussion invitation; a member with an opinion sees their saved opinion and edit action even outside the current opinion page. Apply a confirmed new opinion before refreshing so a failed read cannot reopen its creation form. Direct links select the owning space, and manual space switches clear incompatible linked targets. The independent Official responses section sits after management controls, directly before Community feedback, and paginates all responses. Response permalinks never switch the community view.

### Moderation workspace

Moderation uses a compact three-tab layout (Users, Feedback, Event log) with one active panel.
Use semantic tables, clear column headings, right-aligned tabular numbers and per-row actions.
Search and current-state filters apply before pagination; do not filter only loaded rows. Count
headers expose the selected sorting with `aria-sort`. Tabs support arrows, Home/End and visible
focus. Tab-specific filters and paging remain in their panels; avoid duplicated headings and
explanatory paragraphs above operational data. Long notes use an explicit disclosure within the
row, and retained-content inspection opens on demand. Tables scroll inside a labelled container
on narrow screens while the surrounding page reflows.
