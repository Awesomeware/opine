// JSON transports explicit interaction-test inputs without changing visual-story defaults.
export function storyUrl(id: string, input: object) {
  const query = new URLSearchParams({ id, viewMode: 'story', testInput: JSON.stringify(input) })
  return `/iframe.html?${query}`
}

export function storyInput<T extends object>(defaults: T): T {
  const input = new URLSearchParams(window.location.search).get('testInput')
  return input ? { ...defaults, ...JSON.parse(input) } : defaults
}
