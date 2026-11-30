import { FeedbackWriteError } from '../common/errors.ts'

export function checkReviewVersion(actual: number, supplied: number) {
  if (actual !== supplied) {
    throw new FeedbackWriteError(
      409,
      'The review has changed. Reload the latest review before saving.',
    )
  }
}
