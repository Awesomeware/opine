export type PostingRestriction = { kind: 'timeout' | 'ban'; expiresAt: string | null }
export type ModerationTarget = {
  userId: string
  name: string
  protected: boolean
  version: number
  restriction: PostingRestriction | null
}
export type ModerationAction = 'delete' | 'timeout' | 'ban' | 'remove-timeout' | 'unban'
export type ModerationInput = {
  targetUserId: string
  action: ModerationAction
  expectedVersion: number
  days?: number
  postId?: string
  commentId?: string
  hideAll?: boolean
  note?: string
}
export type ModerationResult = {
  target: ModerationTarget
  deletedCommentId: string | null
  hidden: { posts: number; comments: number; reactions: number; responses: number }
}
export type ModerationOverview = {
  totalActions: number
  feedback: {
    postId: string
    title: string | null
    publicId: string | null
    archived: boolean
    count: number
  }[]
  users: (ModerationTarget & { totalActions: number; timeoutCount: number; banCount: number })[]
  nextFeedbackOffset: number | null
  nextUserOffset: number | null
}
export type ModerationEvent = {
  id: string
  createdAt: string
  eventType: string
  actor: { id: string; name: string } | null
  target: { id: string; name: string } | null
  post: { id: string; title: string; publicId: string; archived: boolean } | null
  details: {
    note?: string
    interventionId?: string
    targetUserId?: string
    postId?: string
    commentId?: string
    responseId?: string
    from?: string | null
    to?: string | null
    expiresAt?: string | null
    hidden?: { posts: number; comments: number; reactions: number; responses: number }
  }
}
export type ModerationEventsPage = {
  items: ModerationEvent[]
  nextCursor: string | null
  previousCursor: string | null
}
