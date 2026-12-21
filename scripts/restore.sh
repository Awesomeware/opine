#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# != 3 || $2 != --confirm || -z ${PGDATABASE:-} || $3 != "$PGDATABASE" ]]; then
  echo 'Usage: PGDATABASE=<database-name> pnpm restore <backup-dir> --confirm <database-name>' >&2
  echo 'Create a fresh database first. The confirmation must match PGDATABASE.' >&2
  exit 1
fi

if [[ $PGDATABASE == *'='* || $PGDATABASE == *'://'* ]]; then
  echo 'PGDATABASE must be a database name, not a connection string.' >&2
  exit 1
fi

backup=$1
diagnostics=$(mktemp "${TMPDIR:-/tmp}/opine-restore.XXXXXX.log")
chmod 600 "$diagnostics"
phase='preflight checks'
trap 'printf "Restore failed during %s. Private diagnostics: %s\n" "$phase" "$diagnostics" >&2' ERR
test -s "$backup/database.dump"
test -f "$backup/.env"
test -s "$backup/config/community.json"
test -s "$backup/config/rules.md"
test -s "$backup/config/game.json"
command -v pg_restore >/dev/null

# Ignore personal psql startup files and confirm the actual connected database,
# rather than relying only on environment settings or service configuration.
phase='connection check'
actual=$(psql -X --no-password --tuples-only --no-align --set=ON_ERROR_STOP=1 \
  --command='select current_database()' 2>>"$diagnostics")
if [[ $actual != "$3" ]]; then
  rm -- "$diagnostics"
  echo 'Connected database does not match the confirmation. Nothing changed.' >&2
  exit 1
fi

# A template0 database has an empty public schema. Refuse existing application
# objects or other user schemas; restoring must never merge with a live install.
phase='empty-database check'
occupied=$(psql -X --no-password --tuples-only --no-align --set=ON_ERROR_STOP=1 \
  --command="select exists (
    select 1 from pg_namespace n
    where n.nspname !~ '^pg_' and n.nspname <> 'information_schema'
      and (n.nspname <> 'public'
        or exists (select 1 from pg_class where relnamespace = n.oid)
        or exists (select 1 from pg_proc where pronamespace = n.oid)
        or exists (select 1 from pg_type where typnamespace = n.oid))
  )" 2>>"$diagnostics")
if [[ $occupied != f ]]; then
  rm -- "$diagnostics"
  echo 'Target database is not empty. Nothing changed.' >&2
  exit 1
fi

# A failed restore rolls back its changes. Original role names and grants are
# intentionally replaced by ownership under the destination connection role.
phase='database restore'
pg_restore --dbname="$PGDATABASE" --single-transaction --no-owner --no-acl \
  --no-password < "$backup/database.dump" 2>>"$diagnostics"
rm -- "$diagnostics"
echo 'Database restored. Copy configuration into a new installation, use an image built for config/game.json, and update DATABASE_URL before starting it.'
