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
  kind: 'text' | 'names' | 'choice'
  options?: string[]
  maxLength: number
  expanded?: boolean
}
const text = (key: string, label: string, expanded = false): DetailField => ({
  key,
  label,
  kind: 'text',
  maxLength: 200,
  expanded,
})
const names = (key: string, label: string): DetailField => ({
  key,
  label,
  kind: 'names',
  maxLength: 100,
})
const choice = (key: string, label: string, options: string[]): DetailField => ({
  key,
  label,
  kind: 'choice',
  options,
  maxLength: 200,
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
    fields: [
      text('classes', 'Class or class combination'),
      text('level', 'Level range'),
      choice('playContext', 'Play context', ['Solo', 'Group', 'Raid', 'Other']),
    ],
  },
  {
    key: 'abilities',
    version: 1,
    label: 'Spells and abilities',
    fields: [
      names('names', 'Spell or ability names'),
      text('rank', 'Rank or version'),
      text('classes', 'Class or class combination'),
      text('level', 'Level range', true),
    ],
  },
  {
    key: 'items',
    version: 1,
    label: 'Items and equipment',
    fields: [
      names('names', 'Item names'),
      text('source', 'Acquisition source'),
      text('classes', 'Relevant class or build'),
    ],
  },
  {
    key: 'encounters',
    version: 1,
    label: 'Zones, NPCs, and encounters',
    fields: [
      text('zone', 'Zone'),
      names('names', 'NPC, enemy, or encounter names'),
      text('level', 'Level range'),
      choice('aspect', 'Aspect', ['Difficulty', 'Population', 'Spawn timing', 'Drops', 'Other']),
    ],
  },
  {
    key: 'quests',
    version: 1,
    label: 'Quests and other content',
    fields: [
      names('names', 'Quest or content names'),
      text('zone', 'Zone'),
      text('stage', 'Stage or objective'),
    ],
  },
  {
    key: 'progression',
    version: 1,
    label: 'Progression and rewards',
    fields: [
      text('system', 'Progression system'),
      text('stage', 'Level range or stage'),
      text('activity', 'Activity or reward'),
    ],
  },
  {
    key: 'economy',
    version: 1,
    label: 'Crafting, trading, and economy',
    fields: [
      names('names', 'Craft, item, or currency'),
      text('activity', 'Market or activity'),
      choice('aspect', 'Aspect', ['Availability', 'Pricing', 'Usefulness', 'Other']),
    ],
  },
  {
    key: 'social',
    version: 1,
    label: 'Social and group play',
    fields: [
      choice('activity', 'Activity', ['Grouping', 'Guilds', 'Raids', 'Friends', 'Other']),
      text('level', 'Level range'),
    ],
  },
  {
    key: 'events',
    version: 1,
    label: 'Events',
    fields: [
      names('names', 'Event names'),
      text('date', 'Approximate date or recurrence'),
      text('activity', 'Activity'),
    ],
  },
  {
    key: 'interface',
    version: 1,
    label: 'Interface and controls',
    fields: [
      text('feature', 'Screen, window, or action'),
      text('input', 'Input method'),
      text('obstacle', 'Specific obstacle'),
    ],
  },
  {
    key: 'accessibility',
    version: 1,
    label: 'Accessibility',
    fields: [
      text('feature', 'Affected feature'),
      text('obstacle', 'Barrier encountered'),
      text('input', 'Input or display context'),
    ],
  },
  {
    key: 'performance',
    version: 1,
    label: 'Performance and stability',
    fields: [
      choice('symptom', 'Symptom', ['Lag', 'Frame rate', 'Disconnect', 'Crash', 'Other']),
      text('activity', 'Affected place or activity'),
      text('frequency', 'Approximate frequency'),
    ],
  },
  {
    key: 'presentation',
    version: 1,
    label: 'Art, audio, and world presentation',
    fields: [
      choice('aspect', 'Aspect', ['Visuals', 'Animation', 'Sound', 'Music', 'Lore', 'Other']),
      names('names', 'Asset, location, or content names'),
    ],
  },
  {
    key: 'communication',
    version: 1,
    label: 'Communication and community relations',
    fields: [
      text('channel', 'Channel or announcement'),
      text('date', 'Approximate date'),
      text('reference', 'Public reference link'),
    ],
  },
  {
    key: 'pricing',
    version: 1,
    label: 'Pricing, shop, and value',
    fields: [
      text('product', 'Product or offer'),
      choice('context', 'Purchase context', ['Expansion', 'Subscription', 'Shop', 'Other']),
      text('price', 'Price and currency'),
    ],
  },
  {
    key: 'service',
    version: 1,
    label: 'Customer service',
    fields: [
      text('channel', 'Service channel'),
      text('date', 'Approximate date'),
      text('aspect', 'Process aspect', true),
      text('experience', 'Experience', true),
    ],
  },
  {
    key: 'enforcement',
    version: 1,
    label: 'Fair play and enforcement',
    fields: [
      text('policy', 'Policy or behavior category'),
      text('activity', 'Affected activity or context'),
      text('reference', 'Public policy link'),
    ],
  },
]
export const bugDetailFields: DetailField[] = [
  { ...text('reproduction', 'Brief reproduction steps', true), maxLength: 1000 },
  text('gameVersion', 'Game version', true),
  text('platform', 'Platform', true),
]
export function getDetailTemplate(key: string, version: number) {
  return detailTemplates.find((template) => template.key === key && template.version === version)
}
export type FeedbackClassification = {
  primaryTopicId: string
  relatedTopicIds: string[]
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
        ![
          'primaryTopicId',
          'relatedTopicIds',
          'intent',
          'templateKey',
          'templateVersion',
          'details',
        ].includes(key),
    )
  )
    return invalid('Unexpected classification fields.')
  if (
    !isUuid(value.primaryTopicId) ||
    !Array.isArray(value.relatedTopicIds) ||
    value.relatedTopicIds.length > 2 ||
    !value.relatedTopicIds.every(isUuid)
  )
    return invalid('Choose one primary topic and up to two related topics.')
  const primaryTopicId = value.primaryTopicId.toLowerCase()
  const relatedTopicIds = value.relatedTopicIds.map((id) => id.toLowerCase()).sort()
  if (
    new Set(relatedTopicIds).size !== relatedTopicIds.length ||
    relatedTopicIds.includes(primaryTopicId)
  )
    return invalid('Choose distinct related topics other than the primary topic.')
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
  const definitions = [...template.fields, ...(value.intent === 'broken' ? bugDetailFields : [])]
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
      if (field.kind === 'choice' && normalized && !field.options?.includes(normalized))
        return invalid(`Choose a valid ${field.label.toLowerCase()}.`)
      if (normalized) details[key] = normalized
    }
  }
  return {
    success: true,
    data: {
      primaryTopicId,
      relatedTopicIds,
      intent: value.intent as FeedbackIntent,
      templateKey: template.key,
      templateVersion: template.version,
      details,
    },
  }
}
