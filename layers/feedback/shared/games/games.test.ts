import assert from 'node:assert/strict'
import { test } from 'node:test'
import { selectedGame, selectGame, validateGamePackage } from './index.ts'
import type { GamePackage } from './types.ts'
import { subjectGroups } from '../analytics/subject-config.ts'

const fixture: GamePackage = {
  id: 'example',
  name: 'Example',
  topicGroups: [{ value: 'general', label: 'General' }],
  topics: [
    {
      id: 'topic',
      name: 'Topic',
      icon: 'example',
      description: 'Example topic',
      group: 'general',
      fields: [
        { key: 'name', label: 'Name', kind: 'text', maxLength: 20 },
        {
          key: 'colors',
          label: 'Colors',
          kind: 'choice',
          maxLength: 20,
          options: ['Red-Blue', 'Green, Gold'],
          multiple: true,
          limit: 2,
        },
      ],
    },
  ],
  subjectGroups: [
    {
      id: 'subject',
      label: 'Subjects',
      singular: 'Subject',
      sources: [{ topicId: 'topic', field: 'name' }],
    },
  ],
}

test('one installation selection supplies the complete game package', () => {
  assert.equal(selectGame({ game: selectedGame.id }), selectedGame)
  assert.equal(subjectGroups, selectedGame.subjectGroups)
})

test('installation selection rejects malformed or unsupported configuration', () => {
  for (const invalid of [
    null,
    [],
    {},
    { game: 'unknown' },
    { game: selectedGame.id.toUpperCase() },
    { game: selectedGame.id, other: true },
  ]) {
    assert.throws(() => selectGame(invalid), /Invalid config\/game.json/)
  }
})

test('game definitions reject ambiguous topics, missing controls and invalid analytics mappings', () => {
  const cases: ((game: GamePackage) => void)[] = [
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
    const game = structuredClone(fixture)
    mutate(game)
    assert.throws(() => validateGamePackage(game), /Invalid game package example:/)
  }
})

test('choice field definitions enforce unique bounded options and single/multiple limits', () => {
  const maxLength = 20
  for (const override of [
    { options: [] },
    { options: ['Red', 'red'] },
    { options: [' Red'] },
    { options: [''] },
    { options: ['x'.repeat(maxLength + 1)] },
    { options: ['Red / Blue'] },
    { options: ['Red\0'] },
    { limit: 0 },
    { limit: 1.5 },
    { multiple: false, limit: 2 },
  ]) {
    const game = structuredClone(fixture)
    Object.assign(game.topics[0]!.fields[1]!, { maxLength }, override)
    assert.throws(() => validateGamePackage(game), /invalid choices/)
  }
})

test('valid synthetic game definitions preserve punctuation in choice options', () => {
  const game = structuredClone(fixture)
  Object.assign(game.topics[0]!.fields[1]!, { options: ['Red-Blue', 'Green, Gold'] })
  assert.equal(validateGamePackage(game), game)
})
