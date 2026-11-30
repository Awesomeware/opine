import { fields, isUuid, validVersion, type Validation } from '../input.ts'

export type ReviewInput = { version: number; latestCommentId: string | null; reviewed: boolean }

export function validateReviewInput(input: unknown): Validation<ReviewInput> {
  const value = fields(input, ['version', 'latestCommentId', 'reviewed'])
  if (
    !value ||
    !validVersion(value.version) ||
    typeof value.reviewed !== 'boolean' ||
    (value.latestCommentId !== null && !isUuid(value.latestCommentId))
  ) {
    return {
      success: false,
      fieldErrors: { form: 'A review version and latest comment are required.' },
    }
  }
  return {
    success: true,
    data: {
      version: value.version,
      reviewed: value.reviewed,
      latestCommentId: value.latestCommentId,
    },
  }
}
