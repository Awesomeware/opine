import type { FeedbackReactions, ReactionKind } from '../../../shared/discussion/contracts'

export type ReactionInput = { kind: ReactionKind | null }

export function getReactions(postPublicId: string) {
  return $fetch<FeedbackReactions>(`/api/feedback/posts/${postPublicId}/reactions`)
}

export function setReaction(postPublicId: string, body: ReactionInput) {
  return $fetch<{ id: string }>(`/api/feedback/posts/${postPublicId}/reactions`, {
    method: 'PUT',
    body,
    retry: 0,
  })
}
