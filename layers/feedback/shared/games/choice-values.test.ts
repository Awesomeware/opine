import assert from 'node:assert/strict'
import { test } from 'node:test'
import { choiceValues, serializeChoices } from './choice-values.ts'
import type { ChoiceField } from './types.ts'

const field: ChoiceField = {
  key: 'colors',
  label: 'Colors',
  kind: 'choice',
  maxLength: 100,
  options: ['Red', 'Blue', 'Green'],
  multiple: true,
  limit: 2,
}

test('choice parsing is generic and preserves unknown legacy values for explicit correction', () => {
  const colors = { ...field, options: ['Red', 'Blue', 'Green'] }
  assert.deepEqual(choiceValues(' red; BLUE / red - retired ', colors), ['Red', 'Blue', 'retired'])
  assert.deepEqual(choiceValues(undefined, colors), [])
  assert.deepEqual(choiceValues(['RED', 'retired'], colors), ['Red', 'retired'])
  assert.equal(serializeChoices(['Red', 'Blue'], colors), 'Red / Blue')
})

test('single choices retain their value without splitting delimiters', () => {
  const single = { ...field, multiple: false, limit: 1, options: ['Red-Blue'] }
  assert.deepEqual(choiceValues('red-blue', single), ['Red-Blue'])
  assert.deepEqual(choiceValues('Red / Blue', single), ['Red / Blue'])
})

test('multiple choice fields retain punctuation inside canonical options', () => {
  const punctuation = { ...field, options: ['Red-Blue', 'Green, Gold', 'Silver; Black'] }
  const selected = ['Red-Blue', 'Green, Gold', 'Silver; Black']
  assert.deepEqual(choiceValues(serializeChoices(selected, punctuation), punctuation), selected)
})
