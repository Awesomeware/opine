import type { ContributionType } from '../../../shared/discussion/contribution-types.ts'
import { validateCommentEditInput } from '../../../shared/discussion/input.ts'

export type CommentForm = {
  body: string
  type: ContributionType | ''
}

/** Omit only unclassified legacy comments; send the selected classification otherwise. */
export function commentEditInput(form: CommentForm) {
  const includeType = form.type

  return validateCommentEditInput({
    body: form.body,
    ...(includeType ? { type: form.type } : {}),
  })
}
