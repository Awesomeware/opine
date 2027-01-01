# Running and debugging locally

Complete the [local setup](../README.md#local-development) first: use the pinned Node/pnpm versions, install dependencies, configure `.env`, start PostgreSQL and apply migrations. Install Zed's [Vue extension](https://zed.dev/docs/languages/vue) for Vue editing support. Its JavaScript/TypeScript debugger is built in.

Nuxt runs the Vite frontend and Nitro backend together. PostgreSQL runs separately in Docker Compose. From the repository root:

| Command           | Behavior                                                        |
| ----------------- | --------------------------------------------------------------- |
| `pnpm dev:local`  | Start/wait for PostgreSQL, then run Nuxt.                       |
| `pnpm dev:debug`  | Start/wait for PostgreSQL, then run Nuxt with server debugging. |
| `pnpm db:up`      | Start/wait for PostgreSQL only.                                 |
| `pnpm db:migrate` | Apply pending migrations to the configured database.            |
| `pnpm db:stop`    | Stop PostgreSQL while preserving its volume.                    |

The app is at `http://localhost:3000`. Both combined run commands refuse to take over an existing Nuxt server or silently switch to another app port. Stop your existing `pnpm dev` before switching to debug mode. The database remains running after you stop Nuxt so sessions and data survive restarts.

Run commands do not apply migrations or seed data. For a fresh database, run `pnpm db:up` and `pnpm db:migrate` first; `pnpm db:seed` adds optional example content. Repeat `db:migrate` after adding or pulling migrations. See [Creating and undoing migrations](migrations.md).

## Dependency maintenance

Use the pinned Node and pnpm versions and commit both dependency manifests and the
lockfile. Prefer stable parent-package updates and compatible transitive refreshes
before overrides. Keep Better Auth and its Drizzle adapter aligned, and keep
Storybook and its Vue/Vite adapter aligned. Run the checks in [Testing](testing.md)
after updating the graph, including the deployment-image smoke test when build
or server dependencies change.

The scoped overrides in [pnpm-workspace.yaml](../pnpm-workspace.yaml) bridge current
upstream constraints:

- Drizzle Kit 0.31.11 and its deprecated core-utils loader use esbuild 0.28.2.
  Recheck configuration loading and schema generation when changing these pins.
- NFT 1.11.23 uses glob 15.0.21 through its asynchronous `glob()` API. Check the
  production build and packaged server after changing this override.
- Archiver 8 uses readdir-glob 4.0.1, preserving its event API while updating
  minimatch. Check archive generation when changing this override.

The release-age exceptions are restricted to the three reviewed matcher releases;
they do not disable the policy for other dependencies. Remove overrides and
exceptions when compatible upstream constraints make them unnecessary.

As of 2027-01-01, `pnpm audit` still reports advisories for tar 7.5.24 through
NFT → `@mapbox/node-pre-gyp` 2.0.3. That parent requires tar 7's extraction streams
and creation callbacks, which tar 8 removes. Do not force tar 8 without adapting
and testing those parent APIs. Revisit this limitation when the parent releases a
compatible update; a passing application suite does not clear these advisories.

## Run in Zed

Open the repository root in Zed. Use the command palette's **task: spawn** action and choose **Opine: run (database + app)**. The checked-in [.zed/tasks.json](../.zed/tasks.json) also provides database start/stop and explicit migration tasks. Task output appears in Zed's terminal.

Zed needs `node`, `pnpm` and `docker` on its task environment's `PATH`. If a desktop-launched Zed cannot find your nvm installation, launch it from a shell after `nvm use` with `zed .`. No machine-specific executable paths or credentials are checked into the project.

## Debug server and browser code

1. Run **Opine: run for debugging (database + app)** through **task: spawn**, and wait for Nuxt to be ready.
2. Press **F4** / **debugger: start** and choose **Opine: attach server**.
3. Start another debug session and choose **Opine: debug browser**. This launches Chrome/Chromium at the app URL. Use that browser for frontend breakpoints; an unrelated existing browser tab is not attached.

The two profiles live in [.zed/debug.json](../.zed/debug.json). They use Zed's [JavaScript debugger](https://zed.dev/docs/languages/javascript#debugging), selecting Node or Chrome as appropriate. Keep both sessions open to step from a browser action into its API handler, switching the active session as needed. Network requests cross debugger sessions; a single Step Into does not cross HTTP.

The browser profile maps Nuxt's `/_nuxt/` URLs to `app/` and Vite's `/_nuxt/@fs/` URLs to absolute filesystem paths. The latter is needed for feature components under `layers/`; without it, their Vue breakpoints may point at nonexistent files under `app/`.

Set breakpoints by clicking beside a source line. For a server check, put a breakpoint inside `server/api/ready.get.ts` before its database query, then request `/api/ready` in the browser. For a frontend check, put one inside a Vue event handler such as `FeedbackPostEditor.vue`'s `save()` and submit that form. Use Zed's Step Over, Step Into, Continue, variables and call-stack controls. The application waits while the relevant runtime is paused.

Server application code uses inspector port **9229**, bound to loopback. The installed Nuxt CLI uses **9230** for its own configuration/build process; attach to 9229 for API handlers and feature use cases. The server profile reconnects after Nitro replaces its server worker. Browser source maps are already enabled in Nuxt development mode, and server maps are enabled by default; production client maps do not need enabling. See [Nuxt debugging](https://nuxt.com/docs/4.x/guide/going-further/debugging).

Stopping an attached debugger disconnects it; it does not stop the run task. Stop Nuxt with **Ctrl-C** in its task terminal, and use **Opine: stop database (keep data)** when finished. No task removes database volumes.

## Troubleshooting

- An unbound breakpoint may mean its module has not loaded yet. Open the relevant page or trigger its API request. Put the breakpoint on executable TypeScript inside `<script setup>`, rather than a type declaration or CSS rule.
- If the server cannot attach, check the run task's inspector output and whether another process occupies 9229/9230. These are local debugging ports, not public listeners.
- If Chrome is not found, install Chrome/Chromium or set `runtimeExecutable` in your local browser debug profile to its executable path. Sign in inside the debugger's browser profile when testing authenticated actions.
- Keep the browser profile's URL aligned with `BETTER_AUTH_URL` and your dev port. If changing the inspector port, update both `dev:debug` and the server attach profile.
- Startup failures are visible in the task terminal. `/api/ready` separates database connectivity failures from frontend issues; a fresh but unmigrated database can pass connectivity and still fail feature queries.

Zed [tasks](https://zed.dev/docs/tasks) own the long-running dev process; [debug sessions](https://zed.dev/docs/debugger) attach separately. This keeps process startup, shutdown and debugger reconnection explicit without putting a perpetual dev server in a pre-debug build task.

## Export Discord forum opening posts locally

The local [export script](../scripts/discord-export.ts) collects forum opening posts for later review and classification. It runs with the repository's Node 26 version and no additional dependencies. The exporter only writes local JSON; the reviewed sample can be seeded separately using the command below. Discord does not support automated user accounts under its terms. User-account endpoint behavior follows this [pinned DiscordChatExporter reference](https://github.com/Tyrrrz/DiscordChatExporter/blob/249c59864b73d0b3b46ac664d33d68479a34bc3d/DiscordChatExporter.Core/Discord/DiscordClient.cs#L445-L505); creation-time sorting follows the [Discord API specification](https://github.com/discord/discord-api-spec/blob/860a27080be053cf05dc1a7f810eec5e0631ef43/specs/openapi.json#L41125-L41145). A live latest-25 export on 2026-12-26 returned all 25 opening posts in three requests, using cached listing messages. This verifies that run, not future API compatibility.

Supply an existing user token through `DISCORDO_TOKEN` or `DISCORD_USER_TOKEN`; there is no token CLI argument or `.env` loading. This interactive Bash/Zsh example reads without echoing or placing the token in shell history and limits the exported variable to a subshell:

```sh
(
  set +x
  printf 'Discord token: '
  IFS= read -rs DISCORD_USER_TOKEN
  printf '\n'
  export DISCORD_USER_TOKEN
  node scripts/discord-export.ts \
    --forum https://discord.com/channels/1435786469968183456/1483591812558880789 \
    --days 30 \
    --output .data/discord/feedback.json
)
```

The optional `--days` and `--output` values shown above are the defaults. Keep exports under the gitignored `.data/` directory. The script creates a private file with mode `0600` and refuses to overwrite an existing destination. Checkpoints have `complete: false`; only a finished export has `complete: true`. There is no automatic resume: after an interrupted run, keep the checkpoint for inspection and choose a new output path to restart.

For a small seed sample, replace `--days 30` with `--latest 25`. Latest mode selects the 25 most recently created threads across active and archived posts, without a date cutoff. It reads newest-first and stops each listing once enough candidates are available, then merges and limits the result. `--latest` accepts 1–1000 and cannot be combined with `--days`.

In date-window mode, the exporter bounds active and archived thread searches to the requested dates using Discord snowflake IDs, paginates in ascending creation order, and checks the UTC interval `[run start − days, run start)` again locally. Older history and new posts arriving during collection are excluded from discovery. Both modes exclude posts created after the run starts. Creation ordering avoids reply-driven page shifts, but concurrent deletions or archive changes can still affect offset pagination: this is a sample, not an atomic snapshot.

Requests are sequential, with a random 5–20-second delay between every request, including pagination; HTTP 429 responses respect a longer server retry delay. The CLI logs a timestamp and cumulative attempt count, including retries, without credentials or message content. Opening messages already supplied in thread listings are reused after exact-ID matching, avoiding additional requests. Only missing starters require an individual lookup using `around` and `limit=1`. Replies are not saved and media is not downloaded. Missing opening posts are skipped and counted; empty opening-post text is flagged for review.

Authors receive fictional names consistent within one run. Output excludes source IDs, usernames, avatars, and source links. Discord mentions, links, known author names, and email addresses are redacted from text, but remaining prose may still identify people: manually review the export before sharing or using it as sample content.

The export bundles the current topic, intent, and field catalog, including the [EQ: Legends topic definitions](../layers/feedback/shared/games/eqlegends/index.ts), and leaves `classification: null` for a later semantic classification pass in the coding conversation; the script makes no model or AI API calls. Follow [topics and intent](feedback.md#topics-and-intent): choose one primary topic and intent, extract only explicitly stated fields appropriate to that topic, keep name lists to five entries, and flag ambiguity for review rather than inventing values.

## Seed the reviewed Discord sample locally

After starting PostgreSQL and applying migrations, run:

```sh
pnpm db:seed:feedback
pnpm dev:local
```

The seed command reads `.data/discord/feedback-seed-23.json` by default, or accepts an explicit reviewed JSON path as its only argument. The private export is gitignored and must be available locally; it is not bundled with the application. This command imports the reviewed 2026-12-26 EQ: Legends sample, using reserved identifiers for that sample rather than acting as a general ongoing Discord synchronizer.

It requires a loopback PostgreSQL URL without connection options and refuses production mode. It validates the complete input and resolved review flags before inserting anything. One transaction adds fictional author records and opening posts, preserving their full text, original dates and classifications. It creates no login credentials, roles, replies, reactions or business events. Stable sample identifiers make repeated or concurrent runs additive: existing posts and edits are preserved. The approved fictional responses in `scripts/feedback-seed-responses.ts` add five official responses under “Community team (example),” including the first tutorial post. Fresh sample imports lock Texture Masking, Named Mob Spawns and the duplicate Zone Guide post; only that duplicate has both a lock and an official response. Existing sample posts can receive missing responses once; lock defaults apply only to newly inserted posts, so changing an existing sample’s locks is an explicit operator action. Repeat runs preserve later unlocks and response changes, and already locked or archived posts are skipped. The duplicate links to the stored public ID for “On Zone Guide,” using the required target installation’s `BETTER_AUTH_URL` (no default hostname). Links are generated when seeding that database, not copied from another installation. No follower notifications are generated for these sample additions. Other local content is retained; no reset or automatic migration runs. The original 25-post exports remain unchanged.

Open `http://localhost:3000/feedback` to browse the sample. This command does not contact Discord.
