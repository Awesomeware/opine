import { randomBytes } from 'node:crypto'

/** A URL-safe public identifier with 72 random bits, independent of internal UUIDs. */
export function createPublicId() {
  return randomBytes(9).toString('base64url')
}
