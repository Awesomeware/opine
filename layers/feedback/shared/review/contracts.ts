export type OfficialResponse = {
  id: string
  publicId: string
  postId: string
  postPublicId: string
  body: string
  author: { name: string }
  createdAt: string
}
export type FeedbackOutcome = {
  latestResponse: OfficialResponse | null
  following: boolean
  canModerate: boolean
  canRespond: boolean
}

export type PostLockResult = { lockedAt: string | null; canEdit: boolean }
export type PostArchiveResult = { archived: true }
