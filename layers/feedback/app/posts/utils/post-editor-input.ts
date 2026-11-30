import { validatePostEditInput } from '../../../shared/posts/input.ts'

export type PostForm = {
  title: string
  description: string
  desiredImprovement: string
  tagIds: string[]
}

export type SubmissionForm = PostForm

/** Send the form's complete selection: the latest successful save wins. */
export function postEditInput(form: PostForm) {
  return validatePostEditInput({
    title: form.title,
    description: form.description,
    desiredImprovement: form.desiredImprovement || null,
    tagIds: form.tagIds,
  })
}
