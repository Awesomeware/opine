import type { ChoiceField } from './types.ts'

/** Retain unmatched saved values so editors can show and explicitly remove them. */
export function choiceValues(value: string | string[] | undefined, field: ChoiceField): string[] {
  const entries = Array.isArray(value) ? value : value === undefined ? [] : [value]
  const canonical = (entry: string) =>
    field.options.find((option) => option.toLowerCase() === entry.trim().toLowerCase())
  const values = entries.flatMap((entry) => {
    if (!field.multiple || canonical(entry)) return [entry]
    return entry.split('/').flatMap((part) => (canonical(part) ? [part] : part.split(/[,;-]/)))
  })
  return [
    ...new Set(
      values
        .map((entry) => entry.trim())
        .filter(Boolean)
        .map((entry) => canonical(entry) ?? entry),
    ),
  ]
}

export function serializeChoices(values: string[], field: ChoiceField): string {
  return values.join(field.multiple ? ' / ' : '')
}
