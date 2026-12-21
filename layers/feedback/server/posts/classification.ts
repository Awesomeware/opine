import { validateClassification } from '../../shared/posts/classification.ts'
import { FeedbackWriteError } from '../common/errors.ts'

export function requireClassification(input: unknown) {
  const result = validateClassification(input)
  if (!result.success) {
    throw new FeedbackWriteError(
      400,
      result.fieldErrors.classification ?? 'Invalid classification.',
    )
  }
  return result.data
}
