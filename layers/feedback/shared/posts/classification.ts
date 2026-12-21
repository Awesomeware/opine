import topicGroupLabels from '../../../../config/topic-groups.json' with { type: 'json' }
import { isUuid, type Validation } from '../input.ts'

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
export const topicGroups = [
  { value: 'character', label: topicGroupLabels.character },
  { value: 'world', label: topicGroupLabels.world },
  { value: 'experience', label: topicGroupLabels.experience },
  { value: 'services', label: topicGroupLabels.services },
] as const
export type DetailField = {
  key: string
  label: string
  kind: 'text' | 'names'
  maxLength: number
}
const text = (key: string, label: string): DetailField => ({
  key,
  label,
  kind: 'text',
  maxLength: 200,
})
const names = (key: string, label: string): DetailField => ({
  key,
  label,
  kind: 'names',
  maxLength: 100,
})
export const detailTemplates: {
  key: string
  version: number
  label: string
  fields: DetailField[]
}[] = [
  { key: 'none', version: 1, label: 'No extra details', fields: [] },
  {
    key: 'classes',
    version: 1,
    label: 'Classes and builds',
    fields: [text('classes', 'Class or class combination')],
  },
  {
    key: 'abilities',
    version: 1,
    label: 'Classes, builds, spells and abilities',
    fields: [
      names('names', 'Spell or ability names'),
      text('classes', 'Class or class combination'),
    ],
  },
  {
    key: 'items',
    version: 1,
    label: 'Items and equipment',
    fields: [names('names', 'Item names'), text('classes', 'Relevant class or build')],
  },
  {
    key: 'encounters',
    version: 1,
    label: 'Zones, NPCs, and encounters',
    fields: [text('zone', 'Zone'), names('names', 'NPC, enemy, or encounter names')],
  },
  {
    key: 'quests',
    version: 1,
    label: 'Quests and other content',
    fields: [names('names', 'Quest or content names'), text('zone', 'Zone')],
  },
  { key: 'progression', version: 1, label: 'Progression and rewards', fields: [] },
  {
    key: 'economy',
    version: 1,
    label: 'Crafting, trading, and economy',
    fields: [names('names', 'Craft, item, or currency')],
  },
  { key: 'social', version: 1, label: 'Social and group play', fields: [] },
  { key: 'events', version: 1, label: 'Events', fields: [names('names', 'Event names')] },
  {
    key: 'interface',
    version: 1,
    label: 'Interface and controls',
    fields: [text('feature', 'Screen, window, or action')],
  },
  {
    key: 'accessibility',
    version: 1,
    label: 'Accessibility',
    fields: [text('feature', 'Affected feature')],
  },
  { key: 'performance', version: 1, label: 'Performance and stability', fields: [] },
  {
    key: 'presentation',
    version: 1,
    label: 'Art, audio, and world presentation',
    fields: [names('names', 'Asset, location, or content names')],
  },
  {
    key: 'communication',
    version: 1,
    label: 'Communication and community relations',
    fields: [text('reference', 'Public reference link')],
  },
  {
    key: 'pricing',
    version: 1,
    label: 'Pricing, shop, and value',
    fields: [text('product', 'Product or offer')],
  },
  { key: 'service', version: 1, label: 'Customer service', fields: [] },
  {
    key: 'enforcement',
    version: 1,
    label: 'Fair play and enforcement',
    fields: [text('reference', 'Public policy link')],
  },
]
export function getDetailTemplate(key: string, version: number) {
  return detailTemplates.find((template) => template.key === key && template.version === version)
}
export type FeedbackClassification = {
  primaryTopicId: string
  intent: FeedbackIntent
  templateKey: string
  templateVersion: number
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
  if (
    Object.keys(value).some(
      (key) =>
        !['primaryTopicId', 'intent', 'templateKey', 'templateVersion', 'details'].includes(key),
    )
  )
    return invalid('Unexpected classification fields.')
  if (!isUuid(value.primaryTopicId)) return invalid('Choose a primary topic.')
  const primaryTopicId = value.primaryTopicId.toLowerCase()
  if (!feedbackIntents.some((intent) => intent.value === value.intent))
    return invalid('Choose a feedback intent.')
  const template = getDetailTemplate(String(value.templateKey), Number(value.templateVersion))
  if (
    !template ||
    typeof value.templateVersion !== 'number' ||
    typeof value.templateKey !== 'string'
  )
    return invalid('Choose a supported detail template.')
  if (!value.details || typeof value.details !== 'object' || Array.isArray(value.details))
    return invalid('Invalid contextual details.')
  const definitions = template.fields
  const details: FeedbackClassification['details'] = {}
  for (const [key, entry] of Object.entries(value.details).sort(([a], [b]) => a.localeCompare(b))) {
    const field = definitions.find((definition) => definition.key === key)
    if (!field) return invalid('Remove details that do not apply to this topic or intent.')
    const validText = (item: unknown): item is string =>
      typeof item === 'string' && !item.includes('\0') && item.trim().length <= field.maxLength
    if (field.kind === 'names') {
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
      primaryTopicId,
      intent: value.intent as FeedbackIntent,
      templateKey: template.key,
      templateVersion: template.version,
      details,
    },
  }
}
