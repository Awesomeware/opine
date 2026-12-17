export const contributionTypes = [
  'same_experience',
  'context',
  'different_view',
  'suggestion',
] as const
export type ContributionType = (typeof contributionTypes)[number]
export type CommentType = ContributionType | 'discussion'
export const commentTypes = [...contributionTypes, 'discussion'] as const

export function isCommentType(value: unknown): value is CommentType {
  return value === 'discussion' || isContributionType(value)
}

export const contributionLabels: Record<ContributionType, string> = {
  context: 'Context or example',
  different_view: 'Different view',
  suggestion: 'Suggestion',
  same_experience: 'Same experience',
}
export const contributionFilterLabels: Record<ContributionType, string> = {
  context: 'Context',
  different_view: 'Different views',
  suggestion: 'Suggestions',
  same_experience: 'Same experiences',
}
export const contributionPrompts: Record<ContributionType, string> = {
  context: 'What context or example would help others understand this feedback?',
  different_view: 'What do you see differently, and why?',
  suggestion: 'What would you suggest, and how would it help?',
  same_experience: 'How does your experience support this feedback?',
}
export function isContributionType(value: unknown): value is ContributionType {
  return typeof value === 'string' && contributionTypes.includes(value as ContributionType)
}
