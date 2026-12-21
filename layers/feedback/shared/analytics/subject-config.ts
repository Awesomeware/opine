import { selectedGame } from '../games/index.ts'

export type { SubjectGroup } from '../games/types.ts'
export const subjectGroups = selectedGame.subjectGroups
export const subjectTypes = subjectGroups.map((group) => group.id)
export const subjectLabel = (id?: string) =>
  subjectGroups.find((group) => group.id === id)?.singular ?? id ?? 'subject'
