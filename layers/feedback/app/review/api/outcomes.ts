import type { FeedbackOutcome } from '../../../shared/review/contracts'
import type { OfficialResponseInput } from '../../../shared/review/input'

export function getOutcome(postPublicId: string) {
  return $fetch<FeedbackOutcome>(`/api/feedback/posts/${postPublicId}/outcome`)
}

export function publishResponse(postPublicId: string, body: OfficialResponseInput) {
  return $fetch<{ id: string; publicId: string; version: number }>(
    `/api/feedback/posts/${postPublicId}/responses`,
    {
      method: 'POST',
      body,
      retry: 0,
    },
  )
}
