export type FeedbackNotification = {
  id: string
  postId: string
  postPublicId: string
  postTitle: string
  responseId: string
  responsePublicId: string
  createdAt: string
  readAt: string | null
}
export type FeedbackNotificationsPage = {
  notifications: FeedbackNotification[]
  nextCursor: string | null
  unreadCount: number
}
