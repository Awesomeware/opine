import assert from 'node:assert/strict'
import { test } from 'node:test'
import { feedbackDateBounds, parseFeedbackDates } from './date-filter.ts'

const now = new Date('2026-03-10T12:30:00Z')

test('feed dates default to all time and bound rolling presets', () => {
  assert.deepEqual(parseFeedbackDates({}), {})
  assert.equal(feedbackDateBounds({}), undefined)
  for (const days of ['7', '30']) {
    const filter = parseFeedbackDates({ days }, now)
    const bounds = feedbackDateBounds(filter, now)!
    assert.equal(bounds.start.getTime(), now.getTime() - Number(days) * 86_400_000)
    assert.equal(bounds.end.getTime(), now.getTime())
  }
})

test('custom feed dates include the final UTC day with an exclusive upper bound', () => {
  const filter = parseFeedbackDates({ from: '2024-02-29', to: '2024-02-29' }, now)
  const bounds = feedbackDateBounds(filter, now)!
  assert.equal(bounds.start.toISOString(), '2024-02-29T00:00:00.000Z')
  assert.equal(bounds.end.toISOString(), '2024-03-01T00:00:00.000Z')
  assert.deepEqual(parseFeedbackDates({ from: '2024-01-01', to: '2024-12-31' }, now), {
    from: '2024-01-01',
    to: '2024-12-31',
  })
})

test('feed rejects invalid, incomplete, future, overlong and mixed date ranges', () => {
  for (const input of [
    { days: 'all' },
    { days: '8' },
    { days: ['7'] },
    { from: '2025-02-29', to: '2025-03-01' },
    { from: '2025-03-01' },
    { to: '2025-03-01' },
    { from: '2025-03-02', to: '2025-03-01' },
    { from: '2026-03-10', to: '2026-03-11' },
    { from: '2024-01-01', to: '2025-01-01' },
    { from: ['2025-03-01'], to: '2025-03-01' },
    { days: '7', from: '2025-03-01', to: '2025-03-01' },
  ])
    assert.throws(() => parseFeedbackDates(input, now))
})
