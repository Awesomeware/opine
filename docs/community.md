# Community configuration

Each Opine installation serves one community. Configure its public name and link in `config/community.json`, and its rules in `config/rules.md`. Both files ship with usable defaults. Opine keeps its own wordmark beside the community name; no settings editor or configuration table is needed.

The repository configures the installation for **EQ: Legends**, linking to the [official EverQuest Legends website](https://www.everquestlegends.com/). These checked-in files also apply to local runs. Forks can replace them with their own community settings.

## Configuration files

Edit `config/community.json`:

```json
{
  "name": "Pine Valley",
  "statisticsPublic": true,
  "url": "https://example.com/community",
  "footerDisclaimer": "An independent fan community, not affiliated with the game's developers or publishers."
}
```

`name` must be a nonempty string. `url` is optional: omit it or use an empty string to hide the community link. When supplied, it must be an absolute HTTP or HTTPS address without embedded credentials. This navigation link is separate from the application's origin, configured through `BETTER_AUTH_URL`.

`footerDisclaimer` is optional plain text displayed below the footer links on every page. Omit it or use an empty string to hide it. HTML and Markdown are displayed literally. The EQ: Legends installation uses this field to state that it is not officially affiliated with GameJawn, Daybreak Games or EQ: Legends. Other installations should replace it with their own wording. Restart the server after changing it; on Render, commit and deploy the updated configuration.

`statisticsPublic` is an optional boolean, defaulting to `true`. When true, Statistics and its analytics API are public. When false, only community managers or administrators see the navigation link or can access statistics; the API enforces the same role check on every request. It does not expose private review data in either mode. Non-boolean values fail startup. Restart the server after changing it.

Write the community rules as Markdown in `config/rules.md`, for example:

```markdown
## Give constructive feedback

Criticism, disagreement and negative feedback are welcome.

- Discuss the **game and ideas** respectfully.
- Do not harass or threaten people.
- Do not post hate speech, personal information or spam.

For general discussion, visit [our community](https://example.com/community).
```

The rules file must contain nonempty text. The server uses [markdown-it](https://github.com/markdown-it/markdown-it) to render headings, lists, emphasis, links, code blocks and images. Raw HTML is disabled and the renderer's default URL filtering remains enabled. This Markdown support applies to installation rules; feedback posts and comments remain plain text.

The page supplies the `h1` (“Community rules”); start sections with `##` and keep heading levels in order. Use descriptive link text and meaningful alternative text for informative images so the configured content remains accessible.

Optional `supportUrl` and `reportUrl` use the same HTTP(S), no-credentials validation as `url`. They link individual support cases and player reports to the operator’s private channels beside the feedback prompts. Omit them or leave them empty when no destination is configured.

The public `GET /api/community` endpoint returns only the name, URL, support/report URLs, footer disclaimer, `statisticsPublic` and rendered rules HTML. Extra JSON keys and raw configuration files are not exposed. Missing files, malformed JSON or invalid settings fail server startup with a configuration error; there is no environment-variable fallback.

## Apply settings

The server reads both files once at startup from `config/` relative to its working directory. For local development, run `pnpm dev` from the repository root. Restart the server after editing either file and reload open browser pages. No rebuild is needed.

For production, place or mount your `config/` directory in the installation's working directory and start the built server from there. For example, with configuration under `/srv/opine/config/` and the build under `/srv/opine/app/.output/`:

```sh
cd /srv/opine
node /srv/opine/app/.output/server/index.mjs
```

Deploy the configuration files alongside the application; copying `.output/` alone is insufficient. Keep deployment-specific versions of these files in your installation configuration and backup process. Authentication and database credentials remain environment settings. The built server does not load `.env` automatically; use the deployment environment or Node's `--env-file` option for those settings.

The public `/rules` page is accessible without signing in. The footer links to it on every page, and post and comment forms link to it where people contribute. There is no mandatory acceptance checkbox or moderation-review contact workflow in this release.

## Complete installation setup

Public community settings complement the existing configuration paths:

- [Local setup and database migrations](../README.md#local-development): Node/pnpm, PostgreSQL, `DATABASE_URL` and migration commands.
- [Discord and authentication secrets](authentication.md#configure-discord): application origin, callback URL, `BETTER_AUTH_SECRET`, `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET`. These remain server-only.
- [First administrator](authentication.md#grant-the-first-administrator) and [role management](authentication.md#administrator-role-management): `pnpm auth:role grant|revoke <user-id> <role>` for operators, or the authenticated administrator API. Administrator and community-manager permissions are independent.
- [Game package](#game-package): operators select the code-defined topics and fields for the installation.
- [Posting limits](feedback.md#posting-limits) and [sign-in limits](authentication.md#sign-in-rate-limits): server-only environment settings tune creation and authentication limits.

Keep installation environment files out of source control and include configuration in the operator's backup process. Follow [Deployment and recovery](deployment.md) for production operation and backup restoration. Account-retention procedures remain tracked in [TODO #10](TODO.md#10-complete-final-deployment-and-retention-checks).

## Game package

Select one game for the installation in [`config/game.json`](../config/game.json):

```json
{ "game": "eqlegends" }
```

This is a build-time choice, shared by the backend, frontend and Storybook. Rebuild
and deploy the application after changing it. An unknown game or inconsistent
package fails the build. There is no game picker or topic administration in the
application UI. Community branding, rules and private contact URLs remain separate
installation settings above.

The browser-safe [`eqlegends` package](../layers/feedback/shared/games/eqlegends/index.ts)
owns its topic names, stable slug IDs, groups, icons, descriptions, optional fields,
privacy guidance, option catalogs and analytics sources. Each topic declares its fields directly;
there is no template catalog, template selection or template version. Changes are
reviewed code changes. Each game keeps its definition and option data together under `shared/games/<game>/`, with an `index.ts` public entrypoint. A new game is a separate typed package registered in
`layers/feedback/shared/games/index.ts`, not a parallel editable database catalog.

The generic `choice` field declares `options: string[]`, `multiple: boolean`,
`limit` and `maxLength`. Options must be nonempty, trimmed and unique ignoring case.
Single fields require limit 1. Multiple-choice options cannot contain `/`, the separator in the retained string format. Known option names are recognized before interpreting legacy punctuation separators. The same definition
drives UI and server validation; it can describe any subject, not just classes or
zones. See [EQL catalog provenance](eqlegends-data.md).

Stored classification includes the game ID. Readiness reports unavailable if any
post, including an archived post, belongs to another game. Deployment traffic must
remain blocked while readiness fails; readiness is not a request-authorization
gate for a server exposed directly. Changing games on a populated installation
requires an explicit data migration or separately authorized reset. Do not change
the configuration to reinterpret existing feedback.

## Dashboard subject groups

Each game package owns `subjectGroups`, with stable IDs, plural/singular labels and
`{ topicId, field }` sources. EQ: Legends supplies zones, items, classes and abilities.
The class group combines the class field on the abilities and items topics. Source
fields must exist on their topic; duplicate topics, field keys, subject IDs or
source mappings fail package validation. No database rows or runtime settings
control those mappings. The same definitions drive the dashboard and server queries.

Changing a field's meaning or removing a topic/field requires a reviewed data
migration. Retired values are removed rather than retained through old templates.
See [classification](feedback.md#topics-and-intent) and [migration guidance](migrations.md).
