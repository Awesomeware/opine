import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateModerationInput } from './moderation-input.ts'
const base = { targetUserId: 'member', expectedVersion: 0 }
test('timeouts require explicit bounded whole days and notes remain private plain text', () => {
  for (const days of [undefined, 0, -1, 1.5, 366, '7'])
    assert.equal(validateModerationInput({ ...base, action: 'timeout', days }).success, false)
  for (const days of [1, 7, 365])
    assert.equal(
      validateModerationInput({ ...base, action: 'timeout', days, note: 'Reason' }).success,
      true,
    )
  assert.equal(
    validateModerationInput({ ...base, action: 'ban', note: 'x'.repeat(2001) }).success,
    false,
  )
  assert.equal(validateModerationInput({ ...base, action: 'ban', note: '\0' }).success, false)
})
test('strict action combinations and account state are validated before authorization', () => {
  for (const input of [
    { action: 'delete' },
    { action: 'unban', hideAll: true },
    { action: 'ban', expectedVersion: -1 },
    { action: 'timeout', days: 7, hidden: true },
    { action: 'ban', commentId: 'invalid' },
  ])
    assert.equal(validateModerationInput({ ...base, ...input }).success, false)
  const result = validateModerationInput({
    ...base,
    action: 'ban',
    hideAll: true,
    note: '  Spam  ',
  })
  assert.ok(result.success)
  assert.equal(result.data.note, 'Spam')
})
