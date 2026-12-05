import configuration from '../../../../config/feedback-analytics.json' with { type: 'json' }
import { fields } from '../input.ts'
import { getDetailTemplate } from '../posts/classification.ts'

export type SubjectGroup = {
  id: string
  label: string
  singular: string
  sources: { template: string; version: number; field: string }[]
}

/** This public build-time configuration is shared by the API, app and Storybook. */
export function parseSubjectConfig(input: unknown): SubjectGroup[] {
  const invalid = (path: string): never => {
    throw new Error(`Invalid config/feedback-analytics.json: ${path}`)
  }
  const root = fields(input, ['version', 'groups'])
  if (
    !root ||
    root.version !== 1 ||
    !Array.isArray(root.groups) ||
    root.groups.length < 1 ||
    root.groups.length > 20
  ) {
    return invalid('expected version 1 and 1–20 groups.')
  }
  const ids = new Set<string>()
  return root.groups.map((entry, index) => {
    const path = `groups[${index}]`
    const group = fields(entry, ['id', 'label', 'singular', 'sources'])
    if (
      !group ||
      typeof group.id !== 'string' ||
      !/^[a-z][a-z0-9-]{0,31}$/.test(group.id) ||
      group.id === 'all' ||
      ids.has(group.id)
    ) {
      return invalid(`${path}: use a unique stable id (not "all").`)
    }
    ids.add(group.id)
    const label = (value: unknown, key: string) => {
      if (
        typeof value !== 'string' ||
        !value.trim() ||
        value.trim().length > 40 ||
        [...value].some((character) => character.charCodeAt(0) < 32)
      ) {
        return invalid(`${path}.${key}: use 1–40 characters of plain text.`)
      }
      return value.trim()
    }
    if (!Array.isArray(group.sources) || group.sources.length < 1 || group.sources.length > 20) {
      return invalid(`${path}.sources: provide 1–20 template fields.`)
    }
    const sources = new Set<string>()
    return {
      id: group.id,
      label: label(group.label, 'label'),
      singular: label(group.singular, 'singular'),
      sources: group.sources.map((entry, sourceIndex) => {
        const source = fields(entry, ['template', 'version', 'field'])
        if (
          !source ||
          typeof source.template !== 'string' ||
          typeof source.version !== 'number' ||
          typeof source.field !== 'string'
        ) {
          return invalid(`${path}.sources[${sourceIndex}]: expected template, version and field.`)
        }
        const field = getDetailTemplate(source.template, source.version)?.fields.find(
          (field) => field.key === source.field,
        )
        const key = `${source.template}:${source.version}:${source.field}`
        if (!field || field.kind === 'choice' || sources.has(key)) {
          return invalid(
            `${path}.sources[${sourceIndex}]: use a distinct supported text or names field.`,
          )
        }
        sources.add(key)
        return { template: source.template, version: source.version, field: source.field }
      }),
    }
  })
}

export const subjectGroups = parseSubjectConfig(configuration)
export const subjectTypes = subjectGroups.map((group) => group.id)
export const subjectLabel = (id?: string) =>
  subjectGroups.find((group) => group.id === id)?.singular ?? id ?? 'subject'
