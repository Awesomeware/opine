import { createHash } from 'node:crypto'

/** Stable fixture identity; callers supply a scenario and actor/resource name. */
export function testId(seed: string): string {
  const hash = createHash('sha256').update(seed).digest('hex')
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}
