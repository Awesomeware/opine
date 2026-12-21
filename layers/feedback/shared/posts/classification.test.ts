import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateClassification } from './classification.ts'
const base = {
  primaryTopicId: '10000000-0000-4000-8000-000000000002',
  relatedTopicIds: [],
  intent: 'adjust',
  templateKey: 'abilities',
  templateVersion: 1,
  details: {},
}
test('normalizes bounded author-supplied names and rejects unknown fields', () => {
  const parsed = validateClassification({
    ...base,
    details: { names: ['  Fireball ', ''], classes: 'Mage / Cleric' },
  })
  assert.equal(parsed.success, true)
  if (parsed.success)
    assert.deepEqual(parsed.data.details, { classes: 'Mage / Cleric', names: ['Fireball'] })
  for (const details of [
    { hidden: 'stale' },
    { names: 'Fireball' },
    { names: Array(6).fill('Name') },
    { names: ['x'.repeat(101)] },
    { classes: 'x'.repeat(201) },
    { classes: '\0' },
  ])
    assert.equal(validateClassification({ ...base, details }).success, false)
})
test('requires complete classification and distinct bounded related topics', () => {
  for (const value of [
    undefined,
    {},
    { ...base, intent: 'unknown' },
    { ...base, templateVersion: '1' },
    { ...base, templateVersion: 2 },
    { ...base, relatedTopicIds: [base.primaryTopicId] },
    { ...base, relatedTopicIds: Array(3).fill('10000000-0000-4000-8000-000000000003') },
  ])
    assert.equal(validateClassification(value).success, false)
})
test('diagnostics only belong to the broken intent and remain optional', () => {
  assert.equal(
    validateClassification({ ...base, details: { reproduction: 'Cast twice' } }).success,
    false,
  )
  assert.equal(
    validateClassification({
      ...base,
      intent: 'broken',
      details: { reproduction: 'Cast twice', platform: 'Linux' },
    }).success,
    true,
  )
  assert.equal(
    validateClassification({
      ...base,
      intent: 'broken',
      details: { reproduction: 'x'.repeat(1001) },
    }).success,
    false,
  )
})

test('class details accept class and level but reject the removed play context', () => {
  const classification = {
    ...base,
    templateKey: 'classes',
    details: { classes: 'Mage / Cleric', level: '20–30' },
  }
  assert.equal(validateClassification(classification).success, true)
  assert.deepEqual(
    validateClassification({
      ...classification,
      details: { ...classification.details, playContext: 'Solo' },
    }),
    {
      success: false,
      fieldErrors: { classification: 'Remove details that do not apply to this topic or intent.' },
    },
  )
})

test('combined character details allow class, abilities, both, or neither', () => {
  for (const details of [
    {},
    { classes: 'Druid / Warrior' },
    { names: ['Harm Touch', 'Thrash'] },
    { classes: 'Druid / Warrior', names: ['Thrash'] },
  ]) {
    const result = validateClassification({ ...base, details })
    assert.equal(result.success, true)
    if (result.success) assert.deepEqual(result.data.details, details)
  }
})
