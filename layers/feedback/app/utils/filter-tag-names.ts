/** Restore tag selections from the comma-separated tags query parameter. */
export function filterTagNames(value: unknown): string[] {
  if (typeof value !== 'string' || value === '') {
    return []
  }

  return [...new Set(value.split(',').map((name) => name.trim().toLowerCase()))]
}
