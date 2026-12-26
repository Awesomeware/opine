import assert from 'node:assert/strict'
import { test } from 'node:test'
import { selectedGame, selectGame, validateGamePackage } from './index.ts'
import { eqlegends } from './eqlegends/index.ts'
import { subjectGroups } from '../analytics/subject-config.ts'

test('one installation selection supplies the complete game package', () => {
  assert.equal(selectGame({ game: 'eqlegends' }), selectedGame)
  assert.equal(selectedGame.topics.length, 17)
  assert.equal(selectedGame.topicGroups.length, 4)
  assert.equal(subjectGroups, selectedGame.subjectGroups)
  assert.deepEqual(
    selectedGame.topics.find((topic) => topic.id === 'abilities')?.fields.map((field) => field.key),
    ['names', 'classes'],
  )
  for (const invalid of [
    null,
    [],
    {},
    { game: 'unknown' },
    { game: 'EQLEGENDS' },
    { game: 'eqlegends', other: true },
  ]) {
    assert.throws(() => selectGame(invalid), /Invalid config\/game.json/)
  }
})

test('game definitions reject ambiguous topics, missing controls and invalid analytics mappings', () => {
  const cases: ((game: typeof eqlegends) => void)[] = [
    (game) => {
      game.subjectGroups = []
    },
    (game) => {
      game.topics.push(game.topics[0]!)
    },
    (game) => {
      game.topicGroups.push(game.topicGroups[0]!)
    },
    (game) => {
      game.topics[0]!.group = 'unknown'
    },
    (game) => {
      game.topics[0]!.fields.push(game.topics[0]!.fields[0]!)
    },
    (game) => {
      game.topics[0]!.fields[0]!.maxLength = 0
    },
    (game) => {
      game.topics[0]!.fields[0]!.label = ' '
    },
    (game) => {
      game.subjectGroups[0]!.sources[0]!.topicId = 'unknown'
    },
    (game) => {
      game.subjectGroups[0]!.sources[0]!.field = 'hidden'
    },
    (game) => {
      game.subjectGroups[0]!.sources.push(game.subjectGroups[0]!.sources[0]!)
    },
    (game) => {
      game.subjectGroups.push(game.subjectGroups[0]!)
    },
    (game) => {
      game.subjectGroups[0]!.id = 'all'
    },
  ]
  for (const mutate of cases) {
    const game = structuredClone(eqlegends)
    mutate(game)
    assert.throws(() => validateGamePackage(game), /Invalid game package eqlegends:/)
  }
})

test('choice field definitions enforce unique bounded options and single/multiple limits', () => {
  for (const override of [
    { options: [] },
    { options: ['Druid', 'druid'] },
    { options: [' Druid'] },
    { options: [''] },
    { options: ['x'.repeat(201)] },
    { options: ['Druid / Wizard'] },
    { options: ['Druid\0'] },
    { limit: 0 },
    { limit: 1.5 },
    { multiple: false, limit: 2 },
  ]) {
    const game = structuredClone(eqlegends)
    Object.assign(game.topics[0]!.fields[1]!, override)
    assert.throws(() => validateGamePackage(game), /invalid choices/)
  }
  const game = structuredClone(eqlegends)
  game.topics[0]!.fields[1] = {
    key: 'colors',
    label: 'Colors',
    kind: 'choice',
    options: ['Red-Blue', 'Green, Gold'],
    multiple: true,
    limit: 2,
    maxLength: 20,
  }
  game.subjectGroups = game.subjectGroups.filter((group) => group.id !== 'class')
  assert.equal(validateGamePackage(game), game)
})
