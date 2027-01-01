# Visual direction

The approved [mockup](feedback-direction.png) is the visual reference for the feedback list and discussion. It defines the layout and identity; the copper/aquamarine palette below supersedes the older colors in all mockups. The mockups remain layout references. The image was generated with the built-in image tool and refined to show the approved logo; its text and controls are illustrative rather than an exact product specification.

## Design rules

- Use an O-shaped warm copper-gold ring surrounding a pine tree, followed by lowercase **pine**. The complete mark reads **Opine**. Implement the mark as SVG, with an accessible name, rather than embedding the raster mockup.
- The browser favicon in `public/favicon.svg` uses the O-and-tree mark on dark neutral gray, without the wordmark. Keep its geometry and colors aligned with `Brand.vue` and the UI tokens; Nuxt's root config declares the icon.
- Use dark neutral surfaces and warm ivory text. Terracotta is the primary action color; aquamarine is the secondary color for links and selection. Pale copper-gold defines the logo ring and keyboard focus, with a moderately saturated green tree (`#79b878`). Label official communication explicitly on a restrained blue-gray surface. Ordinary topic and intent badges are neutral gray. Use self-hosted Source Sans 3 for body text and controls, with Source Serif 4 for headings and the wordmark. Give titles and selected filters bold weight, authors semibold weight, and supporting metadata normal weight. Avoid repeated gradient cards, oversized introductory headings, and decoration that makes unrelated content look equivalent.
- Give the list a compact heading and search/filter toolbar. Feedback entries are rows with separators, a readable title and excerpt, quiet author/date metadata, and a consistent Official response indicator. Preserve newest-first ordering, explicit filter application, pagination, and loading/error/empty states.
- Present the author's proposal as open reading text. Place response and follow controls in a supporting desktop column. Place the complete paginated Official responses history after management controls, directly above Community feedback, using labelled dark teal surfaces and accent rules. Community navigation never hides responses.
- Use flat contribution entries, a small identifying symbol and explicit type label, and clear type badges. Use a single Opinions/Discussion navigation row. Show all opinion types together without type-filter controls. Each space is chronological; selection and keyboard focus remain visible.
- Keep Agree and Disagree neutral and secondary, with separate labelled counts. Use quiet Copy link and edit actions. Give following and adding a typed contribution more emphasis.
- Keep response publication available to community managers through compact disclosure controls. Preserve authorization, validation, clear handling of uncertain responses, conflict review, and explicit publication. Form state follows [UI conventions](../ui.md#vue-component-readability).

## Copper aquamarine palette and icon intent

Adapt [Figma scheme #14, Copper aquamarine dream](https://www.figma.com/resource-library/website-color-schemes/) for a dark reading interface. Keep most of the page neutral. The dark theme uses orange primary actions and a matching logo ring, with deep pine ordinary badges; panels and the filter sidebar remain neutral gray. Copper-gold focus and aquamarine navigation retain distinct roles.

| Role                      | Color                  | Intent                                                            |
| ------------------------- | ---------------------- | ----------------------------------------------------------------- |
| Page / raised surface     | `#191c1e` / `#24292c`  | Near-neutral dark gray; content stays dominant.                   |
| Primary action            | `#d6794d`              | Orange buttons with dark labels and matching borders.             |
| Secondary / links         | `#91bdc3`              | A lighter aquamarine adaptation for readable links and selection. |
| Brand ring / focus        | `#d6794d` / `#dcaa89`  | Ring matches primary actions; keyboard focus stays copper-gold.   |
| Reading / supporting text | `#f5f0e9` / `#c1beb8`  | Ivory and neutral warm gray.                                      |
| Topic / intent badges     | `#e3dfda` on `#1c4018` | Deep pine accents with readable light labels.                     |
| Official communication    | `#74d6cc` on `#25383e` | Brighter teal accents, always accompanied by an explicit label.   |

The original scheme’s deep blue-green `#30525c` and aquamarine `#4c848d` inform the cool side; lighter and darker adaptations serve text and surface contrast. Pale copper `#dcaa89` remains the dark theme’s focus and private review color. Orange `#d6794d` fills primary actions and the logo ring, with hover `#e59168`; badges use deep pine `#1c4018`. Share feedback and Apply filters both use the primary action treatment, with softly rounded corners and no contrasting outline. Secondary buttons remain neutral and outlined. Readability and the warm/cool visual hierarchy are separate checks.

Icons are small illustrations within this restrained palette. Opinions and suggestions use a lit yellow bulb; Context uses a burgundy book with a light rose outline; Same experience uses a sage speech bubble; Discussion uses blue overlapping bubbles; Different view uses lavender scales. Dark bulb/book fills are decorative, with high-contrast outlines. Utility symbols and both thumbs remain neutral so a contrasting opinion never looks like an error. Topic emoji retain their natural colors. Never use icon hue alone to communicate type, selection or status.

Keep Source Sans 3 at normal weight for reading, semibold for labels and authors, and bold for titles and selection. Source Serif 4 distinguishes section headings and the wordmark. Keep body line height at 1.5 and multiline input at 1.65; use lighter text rather than thin font weights for secondary hierarchy. Fonts remain self-hosted.

The shared [theme story](../../layers/ui/app/components/Theme.stories.ts) shows typography, actions, icons and form states using production components. Tokens are defined in [tokens.css](../../layers/ui/app/assets/css/tokens.css); contrast checks use their computed values rather than a duplicated palette.

## Light and dark appearance

Both modes retain the copper/aquamarine identity and illustrated icon meanings.
Dark uses the palette above. Light adapts [Sanzo Wada combination 229](https://sanzo-wada.dmbk.io/combination/229):
Neutral Gray `#b5d1cc` for the page, a lighter `#cadeda` sidebar, and Deep Slate Olive
`#172713` text and badges. Its primary actions use the approved warmer orange
`#b35a24` with ivory labels; border `#b05923` is nearly identical while keeping the
control edge readable. Official response labels use blue `#244f80` on `#e0eafa`,
clearly distinct from ordinary olive badges.
Icon outlines and fills are tuned separately for each background. Exact values
are owned by [light.css](../../layers/ui/app/assets/css/themes/light.css) and
[dark.css](../../layers/ui/app/assets/css/themes/dark.css); neither inherits colors
from the other. Typography and spacing are shared. See [theme foundations](../ui.md#theme-foundations)
for customization, persistence and verification.

## Scope and practical adaptations

Desktop is the priority. Stack columns and wrap controls at narrow widths without adding a separate mobile experience. Preserve accessible names, keyboard interaction, readable contrast, validation feedback, and ordinary content without horizontal page scrolling.

The image's **Implemented** label is illustrative; public workflow statuses are not part of the current model. The pictured **Reply** actions are **Comment link** permalinks; nested replies remain deferred. Use **Official response(s)** consistently for explicitly published team communication. The internal `team` API filter remains available for loading the independent response history. An ordinary comment from a manager is still an ordinary contribution.

Use genuine stored content and dates. Initials may identify contributors decoratively, but do not add profile images, fabricated activity counts, popularity scores, curated summaries, related posts, or new statuses. Use four explicit opinion types and a separate plain-text Discussion composer, following the [participation rules](../feedback.md#discussion-and-reactions). Keep each space flat.

Classification replaces flat tags: show the primary topic and intent clearly, with populated contextual details. Keep them distinct from official response indicators and comment contribution types. Require explicit topic/intent choices; contextual details remain optional. Topic management is an administrator action. See [domain rules](../feedback.md#topics-and-intent).

Moderation and community configuration use this same visual system. Remaining deployment and retention checks are tracked in [the implementation checklist](../TODO.md#10-complete-final-deployment-and-retention-checks). A separate mobile experience and interactive branding editor remain outside the current release.

## Implementation and verification

Shared foundations and controls belong in `layers/ui/`; feature-specific rendering and stories belong in `layers/feedback/`. Keep styling scoped to its owner and remove migrated global rules. See [UI development](../ui.md).

Use deterministic stories for visual states and representative long content. Verify component behavior with `pnpm test:ui`, full journeys with `pnpm test:e2e`, and both application and Storybook typechecks/builds. Inspect fresh desktop screenshots and a narrow-screen layout. Screenshots are review artifacts; this iteration does not establish approved screenshot regression baselines.

## Feedback dashboard target

The [interactive dashboard](dashboard-mockup.html) and [desktop preview](dashboard-mockup.png)
record the original visual direction for `/feedback/dashboard`. The following approved
refinement supersedes their filter layout and explorer-only interactions. Use the current
copper/aquamarine palette, readable separators and stacked narrow arrangement.

The page reads **shared search and filters → two summary totals → full-width chart →
breakdowns and matching feedback**. Search, topic, feedback type and date range apply to
all figures together. Date choices are Last 7 days, Last 30 days (default) and Custom range
with labelled From/To inputs. Keep the form visible during loads and errors. Apply filters
submits drafts together; Clear filters restores the default scope. Totals are summaries,
not reset actions.

Keep a separate **Feedback by topic** count list above **Frequently named subjects** in
the breakdown column. Topic rows are mutually exclusive post counts; named-subject rows
can overlap. Both select shared filters, and removable filters remain visible above.
The other column shows Explore feedback and its paginated results.

Place **Bug Reports | All feedback** beside **Weekly | Monthly**, with 8px spacing within
each group and a larger separation between groups. Use warm primary color for content
selection and cool accent for period selection. Groups wrap on narrow screens. Longer
custom-range charts scroll inside their own region, preserving readable bars.

Chart clicks remain a shortcut. A visible **Results period** dropdown also selects a
bucket, and a removable chip spells out its dates and Bug reports/Feedback posts scope.
Only this drilldown narrows the result list independently of the shared filters. Production
result titles link to existing feedback pages. Loading, error and empty states follow
[dashboard domain rules](../feedback.md#feedback-dashboard). Production components also
supply the Storybook examples.

Subject tabs and labels come from [dashboard group configuration](../community.md#dashboard-subject-groups). The mock’s game-specific labels illustrate the shipped configuration. Names split on `/`, `-`, comma and semicolon; whitespace alone preserves multi-word names.
