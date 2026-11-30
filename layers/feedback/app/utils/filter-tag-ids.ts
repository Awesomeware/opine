/** Read repeated tag IDs from a URL, including older links with a single tagId. */
export function filterTagIds(query: { tagIds?: unknown; tagId?: unknown }): string[] {
  const value = query.tagIds ?? query.tagId
  const values = Array.isArray(value) ? value : [value]
  return [
    ...new Set(
      values
        .filter((id): id is string => typeof id === 'string' && id !== '')
        .map((id) => id.toLowerCase()),
    ),
  ]
}
