import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateAnalyticsInput, normalizeSubject } from './input.ts'
import { analyticsPeriods } from './periods.ts'

const now = new Date('2026-12-05T23:59:59Z')

test('dashboard input defaults and exact subjects are normalized without interpreting text search', () => {
  assert.deepEqual(validateAnalyticsInput({}, now), {
    success: true,
    data: { weeks: 8, period: 'week', page: 1 },
  })
  assert.deepEqual(
    validateAnalyticsInput(
      {
        subjectType: 'ability',
        subject: '  HARM\t\n\u00a0Touch ',
        weeks: '4',
        period: 'month',
        page: '99',
        bucket: '2026-11-02',
      },
      now,
    ),
    {
      success: true,
      data: {
        weeks: 4,
        period: 'month',
        page: 99,
        subjectType: 'ability',
        subject: 'harm touch',
        bucket: '2026-11-02',
      },
    },
  )
  assert.deepEqual(validateAnalyticsInput({ q: '  Druid_%  ', intent: 'suggest' }, now), {
    success: true,
    data: { weeks: 8, period: 'week', page: 1, q: 'Druid_%', intent: 'suggest' },
  })
  assert.equal(normalizeSubject('　Druid\u202f / Warrior　'), 'druid / warrior')
})

test('dashboard input rejects ambiguous, repeated, malformed and obsolete filters', () => {
  for (const query of [
    null,
    [],
    { private: 'true' },
    { weeks: '12' },
    { period: 'year' },
    { page: '0' },
    { page: '1.5' },
    { page: '-1' },
    { page: '1000000000' },
    { q: ['one', 'two'] },
    { q: 'x'.repeat(201) },
    { q: '\0' },
    { subjectType: 'zone' },
    { subject: 'PoH' },
    { subjectType: 'npc', subject: 'PoH' },
    { subjectType: 'zone', subject: 'PoH', q: 'PoH' },
    { intent: 'resolved' },
    { bucket: '2026-12-01' },
    { bucket: '2026-10-06' },
    { weeks: '4', bucket: '2026-10-05' },
    { period: 'month', bucket: '2026-10-01' },
  ])
    assert.equal(validateAnalyticsInput(query, now).success, false, JSON.stringify(query))
})

test('complete UTC weeks exclude the current week and monthly buckets clip their boundaries', () => {
  const weekly = analyticsPeriods(8, 'week', now)
  assert.deepEqual(weekly.range, { start: '2026-10-05', end: '2026-11-30' })
  assert.equal(weekly.buckets.length, 8)
  assert.equal(weekly.buckets[7]!.end, '2026-11-30')
  assert.ok(weekly.buckets.every((bucket) => !bucket.partial && bucket.count === 0))
  const monthly = analyticsPeriods(8, 'month', now)
  assert.deepEqual(
    monthly.buckets.map(({ start, end, partial }) => ({ start, end, partial })),
    [
      { start: '2026-10-05', end: '2026-11-01', partial: true },
      { start: '2026-11-01', end: '2026-11-30', partial: true },
    ],
  )
  assert.deepEqual(analyticsPeriods(4, 'week', new Date('2027-01-04T00:00:00Z')).range, {
    start: '2026-12-07',
    end: '2027-01-04',
  })
  assert.deepEqual(analyticsPeriods(4, 'week', new Date('2027-01-03T23:59:59.999Z')).range, {
    start: '2026-11-30',
    end: '2026-12-28',
  })
  assert.equal(
    analyticsPeriods(8, 'month', new Date('2026-12-07T00:00:00Z')).buckets[1]!.partial,
    false,
  )
})
