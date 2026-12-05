import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSubjectConfig, subjectGroups } from './subject-config.ts'

const questGroup = {
  id: 'quest',
  label: ' Quests ',
  singular: ' Quest ',
  sources: [{ template: 'quests', version: 1, field: 'names' }],
}
const configuration = () => ({ version: 1, groups: [structuredClone(questGroup)] })

test('public subject configuration supports custom categories and supported text or names fields', () => {
  const config = configuration()
  config.groups[0]!.sources.push({ template: 'quests', version: 1, field: 'stage' })
  assert.deepEqual(parseSubjectConfig(config), [
    { ...questGroup, label: 'Quests', singular: 'Quest', sources: config.groups[0]!.sources },
  ])
  assert.ok(subjectGroups.some((group) => group.id === 'class'))
  assert.ok(subjectGroups.some((group) => group.id === 'ability'))
})

test('invalid subject configuration fails clearly instead of silently changing grouping', () => {
  const invalidConfigurations: unknown[] = [
    null,
    [],
    {},
    { ...configuration(), version: 2 },
    { ...configuration(), unexpected: true },
    { version: 1, groups: [] },
    { version: 1, groups: [questGroup, questGroup] },
  ]
  for (const patch of [
    { id: 'all' },
    { id: 'Quest' },
    { id: '' },
    { label: ' ' },
    { singular: '' },
    { label: 'Quests\nprivate' },
    { unexpected: true },
    { sources: [] },
    { sources: [questGroup.sources[0], questGroup.sources[0]] },
    { sources: [{ template: 'unknown', version: 1, field: 'names' }] },
    { sources: [{ template: 'quests', version: 2, field: 'names' }] },
    { sources: [{ template: 'quests', version: '1', field: 'names' }] },
    { sources: [{ template: 'quests', version: 1, field: 'missing' }] },
    { sources: [{ template: 'encounters', version: 1, field: 'aspect' }] },
    { sources: [{ template: 'quests', version: 1, field: 'names', unexpected: true }] },
  ]) {
    invalidConfigurations.push({ version: 1, groups: [{ ...questGroup, ...patch }] })
  }
  for (const input of invalidConfigurations) {
    assert.throws(
      () => parseSubjectConfig(input),
      /Invalid config\/feedback-analytics\.json:/,
      JSON.stringify(input),
    )
  }
})
