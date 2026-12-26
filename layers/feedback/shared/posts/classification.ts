import { choiceValues, serializeChoices } from '../games/choice-values.ts'
import type { Validation } from '../input.ts'
import { selectedGame, getTopic } from '../games/index.ts'

export const feedbackIntents = [
  {
    value: 'adjust',
    label: 'Adjust something',
    prompt: 'What feels off, and what effect does it have? A proposed solution is optional.',
  },
  {
    value: 'suggest',
    label: 'Suggest something new',
    prompt: 'What is missing, and what would it help you do?',
  },
  {
    value: 'broken',
    label: 'Something seems broken',
    prompt: 'What did you expect, and what happened instead?',
  },
  {
    value: 'experience',
    label: 'Share an experience',
    prompt: 'What happened, and how did it affect your experience?',
  },
  { value: 'question', label: 'Ask a question', prompt: 'What would you like clarified?' },
  {
    value: 'praise',
    label: 'Praise or preserve something',
    prompt: 'What works well, and why should it be kept?',
  },
] as const
export type FeedbackIntent = (typeof feedbackIntents)[number]['value']
export type FeedbackClassification = {
  gameId: string
  topicId: string
  intent: FeedbackIntent
  details: Record<string, string | string[]>
}
export function validateClassification(input: unknown): Validation<FeedbackClassification> {
  const invalid = (message: string): Validation<FeedbackClassification> => ({
    success: false,
    fieldErrors: { classification: message },
  })
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return invalid('Choose a primary topic and intent.')
  const value = input as Record<string, unknown>
  if (Object.keys(value).some((key) => !['gameId', 'topicId', 'intent', 'details'].includes(key)))
    return invalid('Unexpected classification fields.')
  if (value.gameId !== selectedGame.id) return invalid('Choose the configured game.')
  const topic = typeof value.topicId === 'string' ? getTopic(value.topicId) : undefined
  if (!topic) return invalid('Choose a supported topic.')
  if (!feedbackIntents.some((intent) => intent.value === value.intent))
    return invalid('Choose a feedback intent.')
  if (!value.details || typeof value.details !== 'object' || Array.isArray(value.details))
    return invalid('Invalid contextual details.')
  const definitions = topic.fields
  const details: FeedbackClassification['details'] = {}
  for (const [key, entry] of Object.entries(value.details).sort(([a], [b]) => a.localeCompare(b))) {
    const field = definitions.find((definition) => definition.key === key)
    if (!field) return invalid('Remove details that do not apply to this topic or intent.')
    const validText = (item: unknown): item is string =>
      typeof item === 'string' && !item.includes('\0') && item.trim().length <= field.maxLength
    if (field.kind === 'choice') {
      if (!validText(entry))
        return invalid(`Choose supported options for ${field.label.toLowerCase()}.`)
      const entries = choiceValues(entry, field)
      if (entries.length > field.limit || entries.some((item) => !field.options.includes(item))) {
        return invalid(
          `Choose up to ${field.limit} supported ${field.label.toLowerCase()} ${field.limit === 1 ? 'option' : 'options'}.`,
        )
      }
      const normalized = serializeChoices(entries, field)
      if (normalized.length > field.maxLength)
        return invalid(
          `Use at most ${field.maxLength} characters for ${field.label.toLowerCase()}.`,
        )
      if (normalized) details[key] = normalized
    } else if (field.kind === 'names') {
      if (!Array.isArray(entry) || entry.length > 5 || !entry.every(validText))
        return invalid(`Enter up to five names, each at most ${field.maxLength} characters.`)
      const entries = entry.map((item) => item.trim()).filter(Boolean)
      if (entries.length) details[key] = entries
    } else {
      if (!validText(entry))
        return invalid(
          `Use at most ${field.maxLength} characters for ${field.label.toLowerCase()}.`,
        )
      const normalized = entry.trim()
      if (normalized) details[key] = normalized
    }
  }
  return {
    success: true,
    data: {
      gameId: selectedGame.id,
      topicId: topic.id,
      intent: value.intent as FeedbackIntent,
      details,
    },
  }
}
