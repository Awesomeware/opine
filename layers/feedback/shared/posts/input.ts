import { validateClassification, type FeedbackClassification } from './classification.ts'

export const postLimits = { title: 200, description: 10_000, desiredImprovement: 5_000 } as const
export type PostInput = {
  title: string
  description: string
  desiredImprovement: string | null
  classification: FeedbackClassification
}

export type PostEditInput = Omit<PostInput, 'classification'> & {
  classification?: FeedbackClassification
}

export type PostFieldErrors = Partial<Record<keyof PostInput | 'form', string>>
export function validatePostContent(
  input: unknown,
): { success: true; data: PostEditInput } | { success: false; fieldErrors: PostFieldErrors } {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return { success: false, fieldErrors: { form: 'Enter your feedback below.' } }
  const fields = input as Record<string, unknown>
  const fieldErrors: PostFieldErrors = {}
  if (
    Object.keys(fields).some(
      (key) => !['title', 'description', 'desiredImprovement', 'classification'].includes(key),
    )
  ) {
    fieldErrors.form = 'The submission contains unexpected fields.'
  }
  const title = typeof fields.title === 'string' ? fields.title.trim() : ''
  const description = typeof fields.description === 'string' ? fields.description.trim() : ''
  const desiredImprovement =
    typeof fields.desiredImprovement === 'string' ? fields.desiredImprovement.trim() || null : null
  if (!title || title.length > postLimits.title)
    fieldErrors.title = `Enter a title between 1 and ${postLimits.title} characters.`
  if (!description || description.length > postLimits.description)
    fieldErrors.description = `Enter your feedback in 1–${postLimits.description} characters.`
  if (
    (fields.desiredImprovement != null && typeof fields.desiredImprovement !== 'string') ||
    (desiredImprovement && desiredImprovement.length > postLimits.desiredImprovement)
  ) {
    fieldErrors.desiredImprovement = `Use no more than ${postLimits.desiredImprovement} characters for your suggested improvement.`
  }
  for (const field of ['title', 'description', 'desiredImprovement'] as const) {
    if (typeof fields[field] === 'string' && fields[field].includes('\0')) {
      fieldErrors[field] = 'Remove the unsupported null character from this field.'
    }
  }
  let classification: FeedbackClassification | undefined
  if ('classification' in fields) {
    const parsed = validateClassification(fields.classification)
    if (!parsed.success) fieldErrors.classification = parsed.fieldErrors.classification
    else classification = parsed.data
  }
  if (Object.keys(fieldErrors).length) return { success: false, fieldErrors }
  return {
    success: true,
    data: {
      title,
      description,
      desiredImprovement,
      ...(classification !== undefined ? { classification } : {}),
    },
  }
}

export function validatePostInput(
  input: unknown,
): { success: true; data: PostInput } | { success: false; fieldErrors: PostFieldErrors } {
  const parsed = validatePostContent(input)
  if (!parsed.success) return parsed
  const classification = parsed.data.classification
  if (!classification) {
    return {
      success: false,
      fieldErrors: { classification: 'Choose a primary topic and intent.' },
    }
  }
  return { success: true, data: { ...parsed.data, classification } }
}

export const validatePostEditInput = validatePostContent
