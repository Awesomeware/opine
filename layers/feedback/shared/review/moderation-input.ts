import { fields, isUuid, type Validation } from '../input.ts'
import type { ModerationInput, ModerationAction } from './moderation-contracts.ts'
const actions: ModerationAction[] = ['delete', 'timeout', 'ban', 'remove-timeout', 'unban']
export function validateModerationInput(input: unknown): Validation<ModerationInput> {
  const value = fields(input, [
    'targetUserId',
    'action',
    'expectedVersion',
    'days',
    'postId',
    'commentId',
    'hideAll',
    'note',
  ])
  const fail = (message: string): Validation<ModerationInput> => ({
    success: false,
    fieldErrors: { form: message },
  })
  if (
    !value ||
    typeof value.targetUserId !== 'string' ||
    !value.targetUserId.trim() ||
    value.targetUserId.length > 200 ||
    value.targetUserId.includes('\0')
  )
    return fail('Choose an account.')
  if (!actions.includes(value.action as ModerationAction))
    return fail('Choose a moderation action.')
  if (
    typeof value.expectedVersion !== 'number' ||
    !Number.isSafeInteger(value.expectedVersion) ||
    value.expectedVersion < 0 ||
    value.expectedVersion >= 2147483647
  )
    return fail('Refresh the account state.')
  if (value.postId !== undefined && !isUuid(value.postId))
    return fail('Invalid feedback reference.')
  if (value.commentId !== undefined && (!isUuid(value.commentId) || !isUuid(value.postId)))
    return fail('Invalid contribution reference.')
  if (value.action === 'delete' && !value.commentId) return fail('Choose a contribution to delete.')
  if (
    value.action === 'timeout'
      ? !(
          typeof value.days === 'number' &&
          Number.isInteger(value.days) &&
          value.days >= 1 &&
          value.days <= 365
        )
      : value.days !== undefined
  )
    return fail('Timeout must be 1–365 whole days.')
  if (value.hideAll !== undefined && (typeof value.hideAll !== 'boolean' || value.action !== 'ban'))
    return fail('Contribution cleanup requires a permanent ban.')
  if (['remove-timeout', 'unban'].includes(String(value.action)) && value.commentId)
    return fail('Reversals cannot delete content.')
  if (
    value.note !== undefined &&
    (typeof value.note !== 'string' || value.note.length > 2000 || value.note.includes('\0'))
  )
    return fail('Moderator notes must be at most 2,000 characters.')
  return {
    success: true,
    data: {
      ...value,
      note: typeof value.note === 'string' ? value.note.trim() : undefined,
    } as ModerationInput,
  }
}

export function validateModerationNote(input: unknown): Validation<{ note?: string }> {
  const value = fields(input, ['note'])
  if (
    !value ||
    (value.note !== undefined &&
      (typeof value.note !== 'string' || value.note.length > 2000 || value.note.includes('\0')))
  )
    return { success: false, fieldErrors: { note: 'Enter at most 2,000 characters.' } }
  return {
    success: true,
    data: { note: typeof value.note === 'string' ? value.note.trim() : undefined },
  }
}
