# Visual direction

The approved [mockup](feedback-direction.png) is the visual reference for the feedback list and discussion. It defines the layout and identity; the approved color and typography refinement below draws on the brighter accents in `example.png` and `example-simplified.png`. The image was generated with the built-in image tool and refined to show the approved logo; its text and controls are illustrative rather than an exact product specification.

## Design rules

- Use an O-shaped gold ring surrounding a pine tree, followed by lowercase **pine**. The complete mark reads **Opine**. Implement the mark as SVG, with an accessible name, rather than embedding the raster mockup.
- The browser favicon in `public/favicon.svg` uses the O-and-tree mark on charcoal, without the wordmark. Keep its geometry and colors aligned with `Brand.vue` and the UI tokens; Nuxt's root config declares the icon.
- Use deep blue-charcoal surfaces, warm ivory text, bright gold participation actions and selected filters, and vivid cyan for official communication. Use self-hosted Source Sans 3 for body text and controls, with Source Serif 4 for headings and the wordmark. Give titles and selected filters bold weight, authors semibold weight, and supporting metadata normal weight. Avoid repeated gradient cards, oversized introductory headings, and decoration that makes unrelated content look equivalent.
- Give the list a compact heading and search/filter toolbar. Feedback entries are rows with separators, a readable title and excerpt, quiet author/date metadata, and a consistent Official response indicator. Preserve newest-first ordering, explicit filter application, pagination, and loading/error/empty states.
- Present the author's proposal as open reading text. Place response and follow controls in a supporting desktop column. Place the complete paginated Official responses history after management controls, directly above Community feedback, using labelled dark cyan surfaces and accent rules. Community filters never hide responses.
- Use flat contribution entries, a small identifying symbol and explicit type label, and clear type badges. Use a single Opinions/Discussion navigation row. Place compact native opinion-type checkboxes beside the Community feedback heading, wrapping on small screens. Each space is chronological; selection and keyboard focus remain visible.
- Keep Agree and Disagree neutral and secondary, with separate labelled counts. Use quiet Copy link and edit actions. Give following and adding a typed contribution more emphasis.
- Keep response publication available to community managers through compact disclosure controls. Preserve authorization, validation, clear handling of uncertain responses, conflict review, and explicit publication. Form state follows [UI conventions](../ui.md#vue-component-readability).

## Scope and practical adaptations

Desktop is the priority. Stack columns and wrap controls at narrow widths without adding a separate mobile experience. Preserve accessible names, keyboard interaction, readable contrast, validation feedback, and ordinary content without horizontal page scrolling.

The image's **Implemented** label is illustrative; public workflow statuses are not part of the current model. The pictured **Reply** actions are **Comment link** permalinks; nested replies remain deferred. Use **Official response(s)** consistently for explicitly published team communication. The internal `team` API filter remains available for loading the independent response history. An ordinary comment from a manager is still an ordinary contribution.

Use genuine stored content and dates. Initials may identify contributors decoratively, but do not add profile images, fabricated activity counts, popularity scores, curated summaries, related posts, or new statuses. Use four explicit opinion types and a separate plain-text Discussion composer, following the [participation rules](../feedback.md#discussion-and-reactions). Keep each space flat.

Classification replaces flat tags: show the primary topic and intent clearly, with secondary related-topic labels and populated contextual details. Keep them distinct from official response indicators and comment contribution types. Require explicit topic/intent choices; contextual details remain optional. Topic management is an administrator action. See [domain rules](../feedback.md#topics-and-intent).

Moderation and community configuration use this same visual system. Remaining deployment and retention checks are tracked in [the implementation checklist](../TODO.md#10-complete-final-deployment-and-retention-checks). A separate mobile experience and interactive branding editor remain outside the current release.

## Implementation and verification

Shared foundations and controls belong in `layers/ui/`; feature-specific rendering and stories belong in `layers/feedback/`. Keep styling scoped to its owner and remove migrated global rules. See [UI development](../ui.md).

Use deterministic stories for visual states and representative long content. Verify component behavior with `pnpm test:ui`, full journeys with `pnpm test:e2e`, and both application and Storybook typechecks/builds. Inspect fresh desktop screenshots and a narrow-screen layout. Screenshots are review artifacts; this iteration does not establish approved screenshot regression baselines.

## Feedback dashboard target

The approved [interactive dashboard](dashboard-mockup.html) and [desktop preview](dashboard-mockup.png) are the canonical visual and interaction target for `/feedback/dashboard`. Keep its compact three-metric overview, full-width bug trend, and two-column named-subject ranking / feedback explorer. Preserve charcoal surfaces, gold emphasis, readable separators and stacked narrow layouts. The artifact uses illustrative data; the application uses actual stored posts.

Subject rows and chart bars filter the explorer; overview counts remain scoped only by the global date range. Search and exact named-subject matching are distinct. Production result titles link to existing feedback pages instead of the artifact’s preview dialog. Loading, error, empty and access states follow [dashboard domain rules](../feedback.md#feedback-dashboard). Reusable components must be the same components demonstrated in Storybook.

The reporting selector is **Last 7 days | Last month**; Last month means a rolling 30 days (default). Both end at the current instant and include recent feedback. Label clipped weekly/monthly bars partial. This approved refinement supersedes the older complete-week selector and sample dates in the static preview.

Subject tabs and labels come from [dashboard group configuration](../community.md#dashboard-subject-groups). The mock’s game-specific labels illustrate the shipped configuration. Names split on `/`, `-`, comma and semicolon; whitespace alone preserves multi-word names.
