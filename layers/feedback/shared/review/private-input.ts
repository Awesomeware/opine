import { fields, type Validation } from '../input.ts'
import { reviewLabels, type ReviewLabel } from './private-contracts.ts'

export type ReviewInput = { label: ReviewLabel }
export type BulkReviewInput = ReviewInput & { postIds: string[] }

function isReviewLabel(value: unknown): value is ReviewLabel {
  return value === null || reviewLabels.some((label) => label === value)
}

export function validateReviewInput(input: unknown): Validation<ReviewInput> {
  const value = fields(input, ['label'])
  if (!value || !isReviewLabel(value.label)) {
    return { success: false, fieldErrors: { label: 'Choose Needs action, Resolved, or no label.' } }
  }
  return { success: true, data: { label: value.label } }
}

export function validateBulkReviewInput(input: unknown): Validation<BulkReviewInput> {
  const value = fields(input, ['label', 'postIds'])
  if (!value || !isReviewLabel(value.label)) {
    return { success: false, fieldErrors: { label: 'Choose Needs action, Resolved, or no label.' } }
  }
  if (
    !Array.isArray(value.postIds) ||
    value.postIds.length < 1 ||
    value.postIds.length > 100 ||
    !value.postIds.every((id) => typeof id === 'string' && /^[A-Za-z0-9_-]{12}$/.test(id))
  ) {
    return { success: false, fieldErrors: { postIds: 'Choose between 1 and 100 feedback posts.' } }
  }
  return { success: true, data: { label: value.label, postIds: [...new Set(value.postIds)] } }
}
