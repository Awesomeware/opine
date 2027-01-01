import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateAnalyticsInput, normalizeSubject } from './input.ts'
import { analyticsPeriods } from './periods.ts'
import { selectedGame, getTopic } from '../games/index.ts'

test('dashboard input defaults and exact subjects are normalized without interpreting text search', () => {
  const now = new Date('2026-12-05T23:59:59Z')
  assert.deepEqual(validateAnalyticsInput({}, now), {
    success: true,
    data: { days: 30, period: 'week', page: 1 },
  })
  assert.deepEqual(
    validateAnalyticsInput(
      {
        subjectType: 'ability',
        subject: '  HARM\t\n\u00a0Touch ',
        days: '7',
        period: 'month',
        page: '99',
        bucket: '2026-11-28',
      },
      now,
    ),
    {
      success: true,
      data: {
        days: 7,
        period: 'month',
        page: 99,
        subjectType: 'ability',
        subject: 'harm touch',
        bucket: '2026-11-28',
      },
    },
  )
  assert.deepEqual(validateAnalyticsInput({ q: '  Druid_%  ', intent: 'suggest' }, now), {
    success: true,
    data: { days: 30, period: 'week', page: 1, q: 'Druid_%', intent: 'suggest' },
  })
  assert.equal(normalizeSubject('　Druid\u202f / Warrior　'), 'druid / warrior')
})

test('dashboard input rejects ambiguous, repeated, malformed and obsolete filters', () => {
  const now = new Date('2026-12-05T23:59:59Z')
  for (const query of [
    null,
    [],
    { private: 'true' },
    { weeks: '8' },
    { days: '8' },
    { period: 'year' },
    { chart: 'all' },
    { chart: '' },
    { chart: ['bugs', 'feedback'] },
    { chart: true },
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
    ...['Druid/Warrior', 'Druid-Warrior', 'Druid,Warrior', 'Druid;Warrior'].map((subject) => ({
      subjectType: 'class',
      subject,
    })),
    { intent: 'resolved' },
    { bucket: '2026-12-01' },
    { bucket: '2026-10-06' },
    { days: '7', bucket: '2026-10-05' },
    { period: 'month', bucket: '2026-10-01' },
  ])
    assert.equal(validateAnalyticsInput(query, now).success, false, JSON.stringify(query))
})

test('statistics accepts explicit chart choices while preserving legacy filter defaults', () => {
  const now = new Date('2026-12-05T23:59:59Z')
  for (const chart of ['bugs', 'feedback'] as const) {
    assert.deepEqual(validateAnalyticsInput({ chart, period: 'month' }, now), {
      success: true,
      data: { days: 30, period: 'month', page: 1, chart },
    })
  }
  assert.deepEqual(validateAnalyticsInput({ days: '7' }, now), {
    success: true,
    data: { days: 7, period: 'week', page: 1 },
  })
})

test('rolling ranges cover exactly 7 or 30 days ending now and clip UTC calendar buckets', () => {
  const instant = new Date('2026-12-05T12:34:56.789Z')
  for (const days of [7, 30] as const) {
    for (const period of ['week', 'month'] as const) {
      const result = analyticsPeriods(days, period, instant)
      assert.equal(result.range.end, instant.toISOString())
      assert.equal(instant.getTime() - new Date(result.range.start).getTime(), days * 86_400_000)
      assert.equal(result.buckets[0]!.partial, true)
      assert.equal(result.buckets.at(-1)!.partial, true)
      assert.equal(result.buckets.at(-1)!.end, '2026-12-06')
    }
  }
  assert.deepEqual(
    analyticsPeriods(7, 'week', instant).buckets.map(({ start, end, partial }) => ({
      start,
      end,
      partial,
    })),
    [
      { start: '2026-11-28', end: '2026-11-30', partial: true },
      { start: '2026-11-30', end: '2026-12-06', partial: true },
    ],
  )
  assert.deepEqual(
    analyticsPeriods(30, 'month', instant).buckets.map(({ start, end, partial }) => ({
      start,
      end,
      partial,
    })),
    [
      { start: '2026-11-05', end: '2026-12-01', partial: true },
      { start: '2026-12-01', end: '2026-12-06', partial: true },
    ],
  )
})

test('UTC calendar boundaries remain whole across year and leap-day transitions', () => {
  const monday = analyticsPeriods(7, 'week', new Date('2027-01-04T00:00:00Z'))
  assert.deepEqual(monday.range, {
    start: '2026-12-28T00:00:00.000Z',
    end: '2027-01-04T00:00:00.000Z',
  })
  assert.equal(monday.buckets.length, 1)
  assert.equal(monday.buckets[0]!.partial, false)
  const leap = analyticsPeriods(30, 'month', new Date('2028-03-01T00:00:00Z'))
  assert.equal(leap.range.start, '2028-01-31T00:00:00.000Z')
  assert.equal(leap.buckets[1]!.partial, false)
})

test('dashboard subjects accept choices from their configured subject group', () => {
  const now = new Date('2026-12-05T23:59:59Z')
  for (const group of selectedGame.subjectGroups) {
    for (const source of group.sources) {
      const field = getTopic(source.topicId)!.fields.find((field) => field.key === source.field)!
      if (field.kind !== 'choice') continue
      const subject = field.options.find((option) => /[-,;]/.test(option)) ?? field.options[0]!
      const input = { subjectType: group.id, subject }
      const expected = {
        days: 30,
        period: 'week',
        page: 1,
        subjectType: group.id,
        subject: normalizeSubject(subject),
      }
      assert.deepEqual(validateAnalyticsInput(input, now), { success: true, data: expected })
    }
  }
})

test('shared filters combine topic, named subject and text search', () => {
  const topicId = selectedGame.topics[0]!.id
  assert.deepEqual(
    validateAnalyticsInput({ topicId, subjectType: 'zone', subject: 'PoH', q: 'crash' }),
    {
      success: true,
      data: {
        days: 30,
        period: 'week',
        page: 1,
        topicId,
        subjectType: 'zone',
        subject: 'poh',
        q: 'crash',
      },
    },
  )
  assert.equal(validateAnalyticsInput({ topicId: 'not-a-topic' }).success, false)
})

test('custom ranges require paired real dates, ordered within today and at most 366 inclusive days', () => {
  const now = new Date('2028-03-01T12:00:00Z')
  for (const dates of [
    { from: '2028-02-29' },
    { to: '2028-02-29' },
    { from: '2027-02-29', to: '2027-03-01' },
    { from: '2028-02-30', to: '2028-03-01' },
    { from: '2028-2-01', to: '2028-03-01' },
    { from: '2028-02-29', to: '2028-02-28' },
    { from: '2028-03-01', to: '2028-03-02' },
    { from: '2027-02-28', to: '2028-03-01' },
    { from: '', to: '' },
    { from: '0000-01-01', to: '0000-01-02' },
  ]) {
    assert.equal(validateAnalyticsInput(dates, now).success, false, JSON.stringify(dates))
  }
  for (const dates of [
    { from: '2028-02-29', to: '2028-02-29' },
    { from: '2027-03-02', to: '2028-03-01' },
  ]) {
    assert.deepEqual(validateAnalyticsInput(dates, now), {
      success: true,
      data: { days: 30, period: 'week', page: 1, ...dates },
    })
  }
})

test('custom ranges override rolling days and include leap day while clipping today to now', () => {
  const now = new Date('2028-03-01T12:34:56.789Z')
  const dates = { from: '2028-02-28', to: '2028-02-29' }
  const result = analyticsPeriods(7, 'month', now, dates)
  assert.deepEqual(result.range, {
    start: '2028-02-28T00:00:00.000Z',
    end: '2028-03-01T00:00:00.000Z',
  })
  assert.deepEqual(
    result.buckets.map(({ start, end }) => ({ start, end })),
    [{ start: '2028-02-28', end: '2028-03-01' }],
  )
  assert.equal(
    analyticsPeriods(30, 'week', now, { ...dates, to: '2028-03-01' }).range.end,
    now.toISOString(),
  )
  assert.equal(
    validateAnalyticsInput({ ...dates, period: 'month', bucket: '2028-02-28' }, now).success,
    true,
  )
  assert.equal(validateAnalyticsInput({ ...dates, bucket: '2028-02-21' }, now).success, false)
})

test('custom calendar buckets preserve years below 100 rather than treating them as twentieth-century dates', () => {
  const now = new Date('2028-03-01T12:00:00Z')
  const dates = { from: '0099-01-01', to: '0099-12-31' }
  assert.equal(validateAnalyticsInput(dates, now).success, true)
  const result = analyticsPeriods(30, 'month', now, dates)
  const months = Array.from(
    { length: 12 },
    (_, index) => `0099-${String(index + 1).padStart(2, '0')}-01`,
  )
  assert.deepEqual(
    result.buckets.map(({ start }) => start),
    months,
  )
  assert.deepEqual(
    result.buckets.map(({ end }) => end),
    [...months.slice(1), '0100-01-01'],
  )
  assert.ok(result.buckets.every(({ partial }) => !partial))
})
