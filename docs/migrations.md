# Creating and undoing migrations

Opine uses Drizzle Kit **0.31.11**, resolved by `pnpm-lock.yaml`. Schema definitions belong to their feature; `server/db/schema.ts` aggregates them, and `drizzle/` contains one committed migration history. Run commands from the repository root.

`pnpm db:migrate` reads `DATABASE_URL` from `.env`; an exported value takes precedence. Check the target before applying changes. Generation and migration-history checks work on files; they do not apply changes to the database.

## Create a migration

1. Edit the owning schema, usually `layers/<feature>/server/schema.ts`. Export new tables through `server/db/schema.ts`. Update the affected application code and tests.
2. Generate a named migration:

   ```sh
   pnpm db:generate --name=add_feedback_field
   ```

3. Review the generated SQL and the changes under `drizzle/meta/`, including `_journal.json`. Check rename prompts carefully: dropping and recreating a column can lose data. For required fields on existing rows, plan the default or backfill before adding a `NOT NULL` constraint.
4. Check the migration history, then apply it to your development database:

   ```sh
   pnpm db:check
   pnpm db:migrate
   ```

5. Run `pnpm test:integration` and the relevant application checks. Review data transformations and compatibility with the deployed application explicitly; tests cover application behavior against the current schema, not migration history. See [Testing](testing.md).
6. Commit schema, SQL, snapshots, journal, application changes and tests together. Once shared or applied to a database whose data matters, preserve the migration unchanged.

Generation compares the TypeScript schema with the previous migration snapshot, not the live database. `db:check` checks migration files, not connectivity or live schema drift. See Drizzle's [generation](https://orm.drizzle.team/docs/drizzle-kit-generate) and [migration](https://orm.drizzle.team/docs/drizzle-kit-migrate) references.

Run `pnpm db:migrate` again to verify applied migrations are not rerun. Do not use `drizzle-kit push` for shared databases; keep changes in reviewed migration files. Application startup never applies migrations automatically.

For a data-only change that cannot be expressed by schema generation:

```sh
pnpm db:generate --custom --name=backfill_feedback_field
```

Write the SQL in the generated empty migration, review it, and follow the same check/test/commit workflow. Keep schema changes in ordinary generated migrations so snapshots continue to describe the intended schema.

## Undo a migration

There is no database `down` command in this project's Drizzle workflow. Choose based on whether the migration has been shared or applied, and whether the database is disposable.

### Generated locally, never applied or shared

For the latest unpublished migration only:

```sh
pnpm exec drizzle-kit drop
```

Select the latest migration in the interactive prompt. In the installed 0.31.11 CLI this removes its SQL file and snapshot and updates the local journal. It does **not** undo SQL in a database. The prompt allows selecting older entries, so check the selection rather than removing an entry from the middle of the history.

Revert the corresponding schema and application changes as well, or edit them to the desired replacement and generate again. Inspect `git diff` and run `pnpm db:check`. Do not delete only the SQL file or manually remove rows from `drizzle.__drizzle_migrations`.

The current upstream [v1 upgrade guide](https://orm.drizzle.team/docs/upgrade-v1) describes a newer migration layout and removal of `drop`. That does not describe this repository's locked 0.31.11 installation. Revisit these instructions when upgrading Drizzle.

### Applied only to your disposable development database

If the migration is unpublished and all local data can be discarded, restore the intended schema, application code and complete migration history in Git first. For a new unpublished migration, remove its artifacts as above. Then stop the development server and recreate **only this project's local Compose database**:

```sh
# Permanently deletes this Compose project's PostgreSQL volume and all its data.
docker compose down --volumes
docker compose up -d --wait
pnpm db:migrate
pnpm db:seed
```

Before running this sequence, confirm the Compose project is your disposable development installation and `DATABASE_URL` points to the recreated local database. Do not use it for shared databases or data you need to keep. Accounts and privileges must be recreated after the reset. Seeding example data is optional.

`pnpm db:reset` is not a migration rollback: it clears application rows while retaining the current schema and migration history. If local data matters, keep the existing history and use the next approach instead.

### Shared, deployed, or applied to data you need to retain

Keep the original migration and create a new **compensating migration** that moves the current database to the desired state:

1. Change the TypeScript schema to the desired state and adjust the application code.
2. Run `pnpm db:generate --name=restore_previous_feedback_shape` and review the generated SQL. Use a custom migration for a data-only correction.
3. Back up the installation. Test the correction against an isolated restored database, including affected data, before applying it to the real installation.
4. Apply the new migration through the normal deployment procedure and commit the complete change.

Restoring the old schema does not restore lost values. Recreating a dropped column produces a new column, and reversing a destructive data update may be impossible without a backup. Use the [backup and restoration procedure](deployment.md#restore-into-an-isolated-installation) when data recovery is required; validate the restored installation before switching traffic. Reverting an application commit alone also does not revert the database schema.

Finally, `drizzle-kit up` upgrades migration snapshot formats; it is not the opposite of `down` and does not apply application migrations. The installed CLI and Drizzle's [up reference](https://orm.drizzle.team/docs/drizzle-kit-up) distinguish that from `migrate`.

## Classification prototype cutover

Migration `0015_feedback_classification` requires an empty `feedback_post` table. It refuses to run over existing posts rather than silently deleting or misclassifying them. This one-time prototype change does not convert legacy tags, posts or clients.

For the specifically intended disposable prototype installation, stop and drain application writers, verify `DATABASE_URL` identifies that installation, then run `pnpm db:reset --confirm <database-name>` using the new release. The command checks the connected database name, clears mapped application tables without `CASCADE`, applies pending migrations, and restores the default topic catalog. An unrelated foreign-key reference blocks clearing. Installation secrets and configuration are untouched. A migration failure after clearing can leave the database empty; fix the migration/setup failure and repeat the explicit reset before starting the application.

Then optionally run `pnpm db:seed`, start the matching application, sign in, and bootstrap the intended administrator/community-manager roles with `pnpm auth:role`. Check readiness, topic administration, classified submission, search and filtering. Old sessions and open tabs are not retained. Do not mix application/schema versions during this cutover or reset any unrelated database. Local test suites exercise disposable targets only; a deployed reset remains a separately targeted operational action.

This authorization applies only to the old prototype records. Once new feedback exists, normal retention, backup/recovery and reviewed upgrade practices apply again.

## Opinions and Discussion prototype cutover

Migration `0018_opinions_and_discussion.sql` refuses to run while comments exist. It replaces the old contribution enum, makes comment type required, and adds a partial unique index for one opinion per member/post. It never silently deletes or converts existing comments. The user has accepted discarding prototype data for this change; no automatic reset runs at startup or deployment.

For the explicitly targeted disposable prototype installation, follow the stop/drain, target verification and `pnpm db:reset --confirm <database-name>` procedure in [Classification prototype cutover](#classification-prototype-cutover). Reset clears application rows before migration and reinstalls the topic catalog; optionally seed the revised examples afterward. Use the matching application/schema pair, discard old sessions/open forms, and re-establish required roles. Verify author Discussion, another member's single editable opinion, official history and readiness before reopening traffic. Hosted reset and deployment are separate operational actions; local tests use only disposable suite databases.

## Moderation retention upgrade

Migration `0019_moderation_tools.sql` preserves existing rows and adds nullable contribution
archive timestamps, current posting restrictions and retained moderation-target references.
Existing contributions remain visible and existing users remain unrestricted. It requires no reset.

Schema compatibility alone is insufficient for release: old application code ignores the new
restriction and archive state. Before deploying, compare against the revision actually live and
follow the [maintenance procedure](render.md#breaking-change-releases) when old readers/writers
could overlap enabled moderation. Do not roll back to code that exposes archived content or lets
restricted accounts contribute. Keep traffic blocked until a compatible enforcing version is
verified. Local migration and fixture setup do not authorize a hosted rollout.

## Combined character topic

Migration `0020_combined_character_topic.sql` combines the two built-in class/build
and spell/ability topics as **Classes, builds, spells and abilities**. It retains
the abilities topic ID ending `002`, moves primary and related assignments from
`001`, removes duplicate assignments, and retains every other topic ID. The
migration locks affected tables while moving assignments. Post content, authors,
contextual details and timestamps are preserved; this is not an author edit or a
reset. Administrator-created topics and their stored templates remain supported.

Ordinary built-in `classes` v1 posts become `abilities` v1, which already supports
class combinations and historical level details. Other stored templates remain
unchanged. The previous application can read this format; pre-deploy migration
requires no schema reset. As always, compare all pending migrations with the
actual live revision before pushing. Previously opened forms referring to `001`
must reload the topic catalog before saving. Saved topic-filter URLs containing
`001` must be reselected using the combined topic; the separate class and ability
dashboard subject filters are unchanged.

## Retired hidden fields

The hidden-field retirement migration permanently removes `desired_improvement`,
`relatedTopicIds`, non-primary topic assignments, and contextual fields that were
accepted by the API without author controls. This applies to archived posts too.
Only fields exposed by the current detail templates survive; `items.classes`
remains and now has an author control. Post identifiers, primary topics, titles,
descriptions, authors and timestamps are unchanged. Retired values are neither
copied elsewhere nor retained for historical display. Earlier migrations remain
immutable records of the previous schema.

This is an incompatible release: the previous application reads the dropped
column and expects the old classification shape. Follow the [maintenance
procedure](render.md#breaking-change-releases) before pushing, drain active work,
and keep maintenance enabled through private verification. The user explicitly
authorized discarding these MVP values without a backup for this release. If the
release fails after migration, repair forward while maintenance remains enabled;
rolling back application code cannot recover removed values or restore compatibility.

The new API rejects retired fields even when their value is empty or null, on both
creation and editing. Clients must reload after deployment. An edit that omits
classification still preserves the current valid classification.

## Game packages

Migration `0022_game_packages.sql` converts the seventeen built-in topic UUIDs to
`eqlegends` topic slugs and replaces classification with exactly `gameId`,
`topicId`, `intent` and `details`. It checks every post, including archived posts,
against the expected old topic/template/version mapping before changing data.
Unknown custom assignments or changed template semantics stop the migration
atomically with the affected public post identifiers. Resolve those cases through
an explicitly agreed mapping or discard decision before retrying; the migration
never silently changes them to General feedback.

The conversion retains destination-supported detail fields and removes other
keys. It drops `feedback_tag`, `feedback_post_tag`, old template metadata and
unreferenced/custom catalog definitions. As a specific retirement exception to
append-only event retention, it deletes only `tag.created` and `tag.updated` events.
Post identifiers, titles, descriptions, authors, timestamps, participation,
follows and all other event rows are preserved. No historical template renderer,
compatibility catalog or legacy API remains. Historical migration files remain
unchanged. Upgrade tests cover the deployed classification schema through the current game-package schema; tests for retired
catalog behavior and intermediate template formats are removed.

This release is incompatible with the previous application. A deployment requires
separate authorization and the [maintenance procedure](render.md#breaking-change-releases):
ask whether the user wants a backup, follow that answer, block traffic, drain work,
apply migrations and start the matching application. Keep traffic blocked through
readiness and private submission/edit/filter/analytics checks. Repair forward if
migration succeeded; old application code cannot read the new schema. Existing
browser tabs need reloading and old UUID topic-filter URLs need reselecting.

The package selection in `config/game.json` is bundled at build time. Readiness
checks stored game IDs, including archived posts, against the selected package.
An unhealthy directly exposed server is not automatically traffic-blocked by
that check; deployment routing must honor readiness. Future field/topic removals
or game changes require explicit migration, with retired data removed rather
than retained via old template versions.

The reset operator command still recognizes the two retired catalog tables when
clearing an explicitly confirmed pre-upgrade database. This narrow operator path
allows upgrading a disposable old installation without `CASCADE`; it does not
retain application reads, APIs or current schema definitions for those tables.
