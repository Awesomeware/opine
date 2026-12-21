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
test('requires complete classification and rejects related topics', () => {
  for (const value of [
    undefined,
    {},
    { ...base, intent: 'unknown' },
    { ...base, gameId: 'another-game' },
    { ...base, topicId: 'classes' },
    { ...base, topicId: '10000000-0000-4000-8000-000000000002' },
    { ...base, templateKey: 'abilities' },
    { ...base, primaryTopicId: base.topicId },
    { ...base, templateVersion: '1' },
    { ...base, templateVersion: 2 },
    { ...base, relatedTopicIds: [base.topicId] },
    { ...base, relatedTopicIds: Array(3).fill('10000000-0000-4000-8000-000000000003') },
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

const retiredDetails: Record<string, string[]> = {
  classes: ['level', 'playContext'],
  abilities: ['rank', 'level'],
  items: ['source'],
  encounters: ['level', 'aspect'],
  quests: ['stage'],
  progression: ['system', 'stage', 'activity'],
  economy: ['activity', 'aspect'],
  social: ['activity', 'level'],
  events: ['date', 'activity'],
  interface: ['input', 'obstacle'],
  accessibility: ['obstacle', 'input'],
  performance: ['symptom', 'activity', 'frequency'],
  presentation: ['aspect'],
  communication: ['channel', 'date'],
  pricing: ['context', 'price'],
  service: ['channel', 'date', 'aspect', 'experience'],
  enforcement: ['policy', 'activity'],
}

test('every retired detail is rejected by create and edit, including null and empty values', () => {
  for (const topic of topics) {
    const keys = [...(retiredDetails[topic.id] ?? []), 'reproduction', 'gameVersion', 'platform']
    for (const key of keys) {
      for (const value of ['Retired value', '', null, []]) {
        for (const intent of ['broken', 'experience']) {
          const classification = {
            ...base,
            topicId: topic.id,
            intent,
            details: { [key]: value },
          }
          const input = { title: 'Feedback', description: 'Body', classification }
          for (const validate of [validatePostInput, validatePostEditInput]) {
            assert.equal(
              validate(input).success,
              false,
              `${topic.id}.${key}: ${intent} ${JSON.stringify(value)}`,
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
        topic.fields.map((field) => [field.key, field.kind === 'names' ? ['Name'] : 'Value']),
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

test('fields are specific to their topic and template machinery is rejected even when empty', () => {
  for (const topicId of ['general', 'performance', 'service']) {
    assert.equal(
      validateClassification({ ...base, topicId, details: { names: ['Hidden'] } }).success,
      false,
    )
  }
  for (const key of ['templateKey', 'templateVersion', 'primaryTopicId', 'relatedTopicIds']) {
    for (const value of ['', null, 0, []]) {
      assert.equal(validateClassification({ ...base, [key]: value }).success, false)
    }
  }
})
