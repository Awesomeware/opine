/** Restore filter selections from the comma-separated query parameter. */
export function filterValues(value: unknown): string[] {
  if (typeof value !== 'string' || value === '') {
    return []
  }

  return [...new Set(value.split(',').map((name) => name.trim().toLowerCase()))]
}
