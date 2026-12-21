export type DetailField = {
  key: string
  label: string
  kind: 'text' | 'names'
  maxLength: number
}

export type FeedbackTopic = {
  id: string
  name: string
  icon: string
  description: string
  group: string
  fields: DetailField[]
  privacyHelp?: string
  privateContact?: 'support' | 'report'
}

export type SubjectGroup = {
  id: string
  label: string
  singular: string
  sources: { topicId: string; field: string }[]
}

export type GamePackage = {
  id: string
  name: string
  topicGroups: { value: string; label: string }[]
  topics: FeedbackTopic[]
  subjectGroups: SubjectGroup[]
}
