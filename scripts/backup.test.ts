import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, writeFile, readFile, stat, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

test('backup and restore preserve private PostgreSQL diagnostics without exposing secrets', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'opine-operator-test-'))
  try {
    const installation = join(directory, 'installation')
    const backup = join(directory, 'backup')
    const bin = join(directory, 'bin')
    await mkdir(join(installation, 'config'), { recursive: true })
    await mkdir(bin)
    for (const path of ['.env', 'config/community.json', 'config/rules.md', 'config/game.json'])
      await writeFile(join(installation, path), 'fixture')
    const secret = 'private-password-and-connection-details'
    for (const command of ['pg_dump', 'pg_restore']) {
      await writeFile(
        join(bin, command),
        `#!/bin/sh\necho 'version mismatch: ${secret}' >&2\nexit 1\n`,
        { mode: 0o700 },
      )
    }
    await writeFile(
      join(bin, 'psql'),
      '#!/bin/sh\ncase "$*" in *current_database*) echo test;; *) echo f;; esac\n',
      { mode: 0o700 },
    )
    const env = {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      PGDATABASE: 'test',
      TMPDIR: directory,
    }
    for (const command of ['backup', 'restore']) {
      if (command === 'restore') await writeFile(join(backup, 'database.dump'), 'invalid archive')
      const args = command === 'backup' ? [installation, backup] : [backup, '--confirm', 'test']
      const result = spawnSync('bash', [`scripts/${command}.sh`, ...args], {
        env,
        encoding: 'utf8',
      })
      assert.notEqual(result.status, 0)
      assert.ok(!result.stderr.includes(secret))
      const path = result.stderr.match(/Private diagnostics: (.+)/)?.[1]
      assert.ok(path, result.stderr)
      assert.equal((await stat(path)).mode & 0o777, 0o600)
      assert.match(await readFile(path, 'utf8'), /version mismatch/)
      if (command === 'backup')
        await assert.rejects(stat(join(backup, 'database.dump')), { code: 'ENOENT' })
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
