import { getDetailTemplate, topicGroups } from './classification.ts'
import { fields, validVersion, type Validation } from '../input.ts'

export type TagInput = {
  name: string
  icon?: string | null
  description: string
  group: string
  templateKey: string
  templateVersion: number
}
export type TagEditInput = TagInput & { isActive: boolean; version: number }

export function validateTagInput(input: unknown): Validation<TagInput> {
  const value = fields(input, [
    'name',
    'icon',
    'description',
    'group',
    'templateKey',
    'templateVersion',
  ])
  if (!value) return { success: false, fieldErrors: { form: 'Enter a topic name.' } }
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  if (!name || name.length > 40 || name.includes('\0'))
    return { success: false, fieldErrors: { name: 'Use 1–40 characters for the topic name.' } }
  if (value.icon !== undefined && value.icon !== null && typeof value.icon !== 'string')
    return { success: false, fieldErrors: { icon: 'Use up to 16 characters for the topic icon.' } }
  const icon = typeof value.icon === 'string' ? value.icon.trim() || null : value.icon
  if (
    icon &&
    (icon.length > 16 ||
      Array.from(icon).some(
        (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
      ))
  )
    return { success: false, fieldErrors: { icon: 'Use up to 16 characters for the topic icon.' } }
  const description = typeof value.description === 'string' ? value.description.trim() : ''
  if (!description || description.length > 200 || description.includes('\0'))
    return {
      success: false,
      fieldErrors: { description: 'Describe this topic in 1–200 characters.' },
    }
  if (!topicGroups.some((group) => group.value === value.group))
    return { success: false, fieldErrors: { group: 'Choose a display group.' } }
  if (
    typeof value.templateKey !== 'string' ||
    typeof value.templateVersion !== 'number' ||
    !getDetailTemplate(value.templateKey, value.templateVersion)
  )
    return { success: false, fieldErrors: { templateKey: 'Choose a supported detail template.' } }
  return {
    success: true,
    data: {
      name,
      description,
      group: value.group as string,
      templateKey: value.templateKey,
      templateVersion: value.templateVersion,
      ...(icon !== undefined ? { icon } : {}),
    },
  }
}

export function validateTagEditInput(input: unknown): Validation<TagEditInput> {
  const value = fields(input, [
    'name',
    'icon',
    'description',
    'group',
    'templateKey',
    'templateVersion',
    'isActive',
    'version',
  ])
  if (!value) return { success: false, fieldErrors: { form: 'Invalid topic changes.' } }
  const parsed = validateTagInput({
    name: value.name,
    icon: value.icon,
    description: value.description,
    group: value.group,
    templateKey: value.templateKey,
    templateVersion: value.templateVersion,
  })
  if (!parsed.success) return parsed
  if (typeof value.isActive !== 'boolean' || !validVersion(value.version))
    return {
      success: false,
      fieldErrors: { form: 'A valid topic version and availability are required.' },
    }
  return {
    success: true,
    data: { ...parsed.data, isActive: value.isActive, version: value.version },
  }
}
