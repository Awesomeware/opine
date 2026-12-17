import type { CommentInput } from '../../../shared/discussion/input'
import type { FeedbackDiscussionPage, FeedbackComment } from '../../../shared/discussion/contracts'
import type { OfficialResponse } from '../../../shared/review/contracts'
import type { CommentType, ContributionType } from '../../../shared/discussion/contribution-types'

export function getDiscussion(
  postPublicId: string,
  type?: CommentType | 'team',
  cursor?: string,
  types?: ContributionType[],
) {
  return $fetch<FeedbackDiscussionPage>(`/api/feedback/posts/${postPublicId}/discussion`, {
    query: {
      ...(type ? { type } : {}),
      ...(types !== undefined ? { types: types.join(',') } : {}),
      ...(cursor ? { cursor } : {}),
    },
  })
}

export function getLinkedResponse(postPublicId: string, publicId: string) {
  return $fetch<{ response: OfficialResponse }>(
    `/api/feedback/posts/${postPublicId}/responses/${encodeURIComponent(publicId)}`,
  )
}

export function createComment(postPublicId: string, body: CommentInput) {
  return $fetch<{ id: string; publicId: string; comment: FeedbackComment }>(
    `/api/feedback/posts/${postPublicId}/comments`,
    {
      method: 'POST',
      body,
      retry: 0,
    },
  )
}
