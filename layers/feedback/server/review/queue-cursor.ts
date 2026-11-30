import { isUuid } from '../../shared/input.ts'
import type { ReviewSort } from '../../shared/review/private-contracts.ts'

export type ReviewCursor = { sort: ReviewSort; value: string | number | null; id: string }

export function parseReviewCursor(input: unknown, sort: ReviewSort): ReviewCursor | undefined {
  if (input === undefined) return undefined
  try {
    if (typeof input !== 'string' || input.length > 256 || !/^[A-Za-z0-9_-]+$/.test(input))
      throw new Error()
    const value = JSON.parse(Buffer.from(input, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >
    if (!value || Object.keys(value).length !== 3 || value.sort !== sort || !isUuid(value.id))
      throw new Error()
    if (sort === 'most_comments') {
      if (
        value.value !== null &&
        (typeof value.value !== 'number' ||
          !Number.isInteger(value.value) ||
          value.value < 0 ||
          value.value > 2147483647)
      )
        throw new Error()
    } else if (
      typeof value.value !== 'string' ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value.value) ||
      value.value.startsWith('0000-') ||
      new Date(value.value).toISOString() !== value.value
    )
      throw new Error()
    return { sort, value: value.value as string | number | null, id: value.id }
  } catch {
    throw new Error('Invalid review cursor.')
  }
}
