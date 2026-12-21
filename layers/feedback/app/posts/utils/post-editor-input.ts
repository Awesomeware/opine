import { validatePostEditInput } from '../../../shared/posts/input.ts'
import { selectedGame } from '../../../shared/games/index.ts'
import type { FeedbackClassification } from '../../../shared/posts/classification'

export type ClassificationDraft = Omit<FeedbackClassification, 'intent'> & {
  intent: FeedbackClassification['intent'] | ''
}

export function emptyClassification(): ClassificationDraft {
  return {
    gameId: selectedGame.id,
    topicId: '',
    intent: '',
    details: {},
  }
}

export type PostForm = {
  title: string
  description: string
  classification: ClassificationDraft
}

export type SubmissionForm = PostForm

/** Send the form's complete selection: the latest successful save wins. */
export function postEditInput(form: PostForm) {
  return validatePostEditInput({
    title: form.title,
    description: form.description,
    classification: form.classification,
  })
}
