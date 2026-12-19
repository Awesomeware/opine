import type { CommentType } from '../discussion/contribution-types.ts'

export type InspectionPost = {
  id: string
  publicId: string
  title: string
  author: { name: string }
  createdAt: string
  archivedAt: string | null
}
export type InspectionPostPage = { posts: InspectionPost[]; nextCursor: string | null }
export type InspectionEntry = {
  id: string
  publicId?: string
  body?: string
  type?: CommentType
  kind?: 'agree' | 'disagree'
  author: { name: string }
  createdAt: string
  archivedAt: string | null
}
export type InspectionDetail = {
  post: InspectionPost & { description: string; desiredImprovement: string | null }
  entries: InspectionEntry[]
  nextCursor: string | null
}
