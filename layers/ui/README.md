# Shared UI

This local Nuxt layer owns shared presentation: tokens and document defaults in `app/assets/css/`, and Vue components with scoped styles and colocated stories in `app/components/`.

The public controls are `Button`, `Badge`, `Notice`, `Brand`, `Icon`, `FilterToolbar`, `MultiSelectFilter`, `Checkbox`, `IconButton`, `Menu`, `MenuItem`, `MenuSeparator`, `ListPanel`, `ListRow`, `SelectionToolbar`, `SnippetPresentation`, `GroupedChoice`, `TextEntries`, and `OptionInput`. Nuxt registers them automatically. Shared UI depends only on Vue and browser APIs; it must not depend on feature layers, authentication, API calls, or server code. Domain-specific components stay in their feature layer.

Run `pnpm storybook` from the repository root to explore the controls. See [UI development](../../docs/ui.md) for their contracts, stylesheet ownership, the incremental migration, and verification commands.

Appearance colors are independently customizable in `app/assets/css/themes/light.css`
and `app/assets/css/themes/dark.css`. `tokens.css` selects the active palette while
keeping common typography and spacing. `AppearanceSelect` is a pure presentation
control; the root app owns its preference cookie and pre-render bootstrap. See
[theme foundations](../../docs/ui.md#theme-foundations).
