type FieldBase = {
  key: string
  label: string
  maxLength: number
}

export type ChoiceField = FieldBase & {
  kind: 'choice'
  options: string[]
  multiple: boolean
  limit: number
}

export type DetailField = (FieldBase & { kind: 'text' | 'names' }) | ChoiceField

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
