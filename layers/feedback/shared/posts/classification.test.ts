import assert from 'node:assert/strict'
import { test } from 'node:test'
import { feedbackIntents, validateClassification } from './classification.ts'
import { topics } from '../games/index.ts'
import { validatePostInput, validatePostEditInput } from './input.ts'
const base = {
  gameId: 'eqlegends',
  topicId: 'abilities',
  intent: 'adjust',
  details: {},
}
test('normalizes bounded author-supplied names and rejects unknown fields', () => {
  const parsed = validateClassification({
    ...base,
    details: { names: ['  Fireball ', ''], classes: 'Magician / Cleric' },
  })
  assert.equal(parsed.success, true)
  if (parsed.success)
    assert.deepEqual(parsed.data.details, { classes: 'Magician / Cleric', names: ['Fireball'] })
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
test('requires a configured game, supported topic and valid intent', () => {
  for (const key of Object.keys(base)) {
    const incomplete = Object.fromEntries(Object.entries(base).filter(([field]) => field !== key))
    const result = validateClassification(incomplete)
    assert.equal(result.success, false, `Missing ${key}`)
    if (!result.success) assert.ok(result.fieldErrors.classification)
  }
  for (const value of [
    undefined,
    {},
    { ...base, intent: 'unknown' },
    { ...base, gameId: 'another-game' },
    { ...base, topicId: 'classes' },
    { ...base, topicId: '10000000-0000-4000-8000-000000000002' },
  ])
    assert.equal(validateClassification(value).success, false)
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

test('create and edit reject fields outside each topic definition, including empty values', () => {
  const fieldKeys = new Set(topics.flatMap((topic) => topic.fields.map((field) => field.key)))
  fieldKeys.add('unknownField')
  for (const topic of topics) {
    const unsupportedKeys = [...fieldKeys].filter(
      (key) => !topic.fields.some((field) => field.key === key),
    )
    for (const key of unsupportedKeys) {
      for (const value of ['Value', '', null, []]) {
        for (const intent of feedbackIntents) {
          const classification = {
            ...base,
            topicId: topic.id,
            intent: intent.value,
            details: { [key]: value },
          }
          const input = { title: 'Feedback', description: 'Body', classification }
          for (const validate of [validatePostInput, validatePostEditInput]) {
            assert.deepEqual(
              validate(input),
              {
                success: false,
                fieldErrors: {
                  classification: 'Remove details that do not apply to this topic or intent.',
                },
              },
              `${topic.id}.${key}: ${intent.value} ${JSON.stringify(value)}`,
            )
          }
        }
      }
    }
  }
})

test('every declared detail field is writable for every intent', () => {
  for (const topic of topics) {
    for (const intent of feedbackIntents) {
      const details = Object.fromEntries(
        topic.fields.map((field) => [
          field.key,
          field.kind === 'choice' ? field.options[0]! : field.kind === 'names' ? ['Name'] : 'Value',
        ]),
      )
      const result = validateClassification({
        ...base,
        topicId: topic.id,
        intent: intent.value,
        details,
      })
      assert.equal(result.success, true, `${topic.id}: ${intent.value}`)
      if (result.success) assert.deepEqual(result.data.details, details)
    }
  }
})

test('classification accepts only its public contract keys', () => {
  for (const key of [
    'unknownField',
    'templateKey',
    'templateVersion',
    'primaryTopicId',
    'relatedTopicIds',
  ]) {
    for (const value of ['Unexpected value', '', null, 0, []]) {
      assert.deepEqual(validateClassification({ ...base, [key]: value }), {
        success: false,
        fieldErrors: { classification: 'Unexpected classification fields.' },
      })
    }
  }
})

test('choice fields canonicalize unique allowed values and reject invented or oversized selections', () => {
  const parsed = validateClassification({
    ...base,
    details: { classes: ' druid, WIZARD;Druid / Cleric' },
  })
  assert.equal(parsed.success, true)
  if (parsed.success) assert.deepEqual(parsed.data.details, { classes: 'Druid / Wizard / Cleric' })
  for (const classes of [
    'Invented class',
    'Druid / Sorcerer',
    ['Druid'],
    'Bard / Cleric / Druid / Wizard / Monk / Ranger',
  ]) {
    assert.equal(validateClassification({ ...base, details: { classes } }).success, false)
  }
  for (const zone of ['Invented zone', 'Lake Nerius / Nektropos Castle', ['Lake Nerius']]) {
    assert.equal(
      validateClassification({ ...base, topicId: 'encounters', details: { zone } }).success,
      false,
    )
  }
  const zone = validateClassification({
    ...base,
    topicId: 'encounters',
    details: { zone: ' temple of cazic-thule ' },
  })
  assert.equal(zone.success, true)
  if (zone.success) assert.deepEqual(zone.data.details, { zone: 'Temple of Cazic-Thule' })
  const empty = validateClassification({ ...base, details: { classes: ' ' } })
  assert.equal(empty.success, true)
  if (empty.success) assert.deepEqual(empty.data.details, {})
})

test('progression systems are optional and preserve the combined upgrade option in bounded selections', () => {
  const progression = { ...base, topicId: 'progression' }
  for (const details of [{}, { systems: '' }]) {
    const parsed = validateClassification({ ...progression, details })
    assert.equal(parsed.success, true)
    if (parsed.success) assert.deepEqual(parsed.data.details, {})
  }
  const systems =
    ' item, spell, discipline upgrades / motes and fragments / Reincarnation / Race unlocks / Experience and levelling / MOTES AND FRAGMENTS '
  const parsed = validateClassification({ ...progression, details: { systems } })
  assert.equal(parsed.success, true)
  if (parsed.success) {
    assert.deepEqual(parsed.data.details, {
      systems:
        'Item, Spell, Discipline upgrades / Motes and fragments / Reincarnation / Race unlocks / Experience and levelling',
    })
  }
  for (const invalid of [
    'Arte unlocks',
    'Item upgrades',
    'Spell and discipline upgrades',
    'Other',
    ['Reincarnation'],
    `${systems} / Class unlocks`,
  ]) {
    assert.equal(
      validateClassification({ ...progression, details: { systems: invalid } }).success,
      false,
    )
  }
})
