import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateOfficialResponseInput } from './input.ts'

test('official responses require a meaningful explanation without workflow metadata', () => {
  assert.deepEqual(
    validateOfficialResponseInput({
      body: '  We are reviewing it.  ',
    }),
    { success: true, data: { body: 'We are reviewing it.' } },
  )
  assert.deepEqual(validateOfficialResponseInput({ body: 'More detail' }), {
    success: true,
    data: { body: 'More detail' },
  })
  for (const input of [
    null,
    [],
    { body: '' },
    { body: '   ' },
    { body: 'x'.repeat(10001) },
    { body: 'Valid', version: 0 },
    { body: 'Valid', version: '1' },
    { body: 'Valid', version: 1 },
    { body: 'Valid', version: 2147483647 },
    { body: 'Valid', status: null },
    { body: 'Valid', status: 'unknown' },
    { body: 'Valid', authorId: randomUUID() },
  ])
    assert.equal(validateOfficialResponseInput(input).success, false)
})
