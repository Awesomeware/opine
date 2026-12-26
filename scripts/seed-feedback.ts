import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { sql } from 'drizzle-orm'
import { user } from '../layers/auth/server/schema.ts'
import { feedbackPost } from '../layers/feedback/server/schema.ts'
import { postLimits, validatePostInput } from '../layers/feedback/shared/posts/input.ts'
import { closeDatabase, getDatabase } from '../server/db/index.ts'

const sampleNamespace = 'opine-eql-discord-2026-12-26'
const defaultFile = '.data/discord/feedback-seed-23.json'

function digest(value: string) {
  return createHash('sha256').update(`${sampleNamespace}:${value}`).digest('hex')
}

export function validateSeedTarget(environment: NodeJS.ProcessEnv) {
  const target = new URL(environment.DATABASE_URL ?? '')
  if (
    environment.NODE_ENV === 'production' ||
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
    target.search ||
    target.hash ||
    target.pathname.length < 2
  ) {
    throw new Error('Feedback seeding requires a local PostgreSQL database without URL options.')
  }
  return target
}

export function parseFeedbackSeed(input: unknown) {
  if (
    !input ||
    typeof input !== 'object' ||
    !('complete' in input) ||
    input.complete !== true ||
    !('posts' in input) ||
    !Array.isArray(input.posts) ||
    !input.posts.length
  ) {
    throw new Error('Expected a complete, nonempty reviewed feedback export.')
  }
  const ids = new Set<string>()
  return input.posts.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object') throw new Error('Invalid seed post.')
    const p = entry as Record<string, unknown>
    const parsed = validatePostInput({
      title: p.title,
      description: p.description,
      classification: p.classification,
    })
    const review = p.classificationReview as Record<string, unknown> | undefined
    if (
      !parsed.success ||
      typeof p.title !== 'string' ||
      p.title.length > postLimits.title ||
      typeof p.description !== 'string' ||
      p.description.length > postLimits.description ||
      typeof p.id !== 'string' ||
      !/^post-\d{4}$/.test(p.id) ||
      ids.has(p.id) ||
      typeof p.authorName !== 'string' ||
      !p.authorName.trim() ||
      p.authorName.length > 100 ||
      p.authorName.includes('\0') ||
      typeof p.createdAt !== 'string' ||
      !Number.isFinite(Date.parse(p.createdAt)) ||
      review?.needsReview !== false ||
      !Array.isArray(review.flags) ||
      review.flags.length ||
      !Array.isArray(p.reviewFlags) ||
      p.reviewFlags.length
    ) {
      throw new Error('Invalid, duplicate, or unreviewed seed post.')
    }
    ids.add(p.id)
    const hash = digest(`post:${p.id}`)
    return {
      id: `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`,
      authorId: `${sampleNamespace}-${digest(`author:${p.authorName}`).slice(0, 24)}`,
      authorName: p.authorName,
      // Preserve the reviewed opening text exactly, including its whitespace.
      title: p.title,
      description: p.description,
      classification: parsed.data.classification,
      createdAt: new Date(p.createdAt),
    }
  })
}

export async function seedFeedback(input: unknown) {
  const posts = parseFeedbackSeed(input)
  return getDatabase().transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(hashtext(${sampleNamespace}))`)
    let createdPosts = 0
    for (const post of posts) {
      await transaction
        .insert(user)
        .values({
          id: post.authorId,
          name: post.authorName,
          email: `${post.authorId}@example.invalid`,
        })
        .onConflictDoNothing({ target: user.id })
      const inserted = await transaction
        .insert(feedbackPost)
        .values({
          id: post.id,
          authorId: post.authorId,
          title: post.title,
          description: post.description,
          classification: post.classification,
          createdAt: post.createdAt,
          updatedAt: post.createdAt,
        })
        .onConflictDoNothing({ target: feedbackPost.id })
        .returning({ id: feedbackPost.id })
      createdPosts += inserted.length
    }
    return { createdPosts, existingPosts: posts.length - createdPosts }
  })
}

if (import.meta.main) {
  try {
    await import('dotenv/config')
    if (process.argv.length > 3)
      throw new Error('Usage: pnpm db:seed:feedback [reviewed-json-file]')
    const target = validateSeedTarget(process.env)
    const input: unknown = JSON.parse(await readFile(process.argv[2] ?? defaultFile, 'utf8'))
    parseFeedbackSeed(input)
    console.log(
      `Seeding local database ${JSON.stringify(target.pathname.slice(1))} at ${target.hostname}:${target.port || '5432'}`,
    )
    const result = await seedFeedback(input)
    console.log(
      `Added ${result.createdPosts} feedback posts; preserved ${result.existingPosts} existing sample posts.`,
    )
  } catch {
    console.error(
      'Feedback seed failed. Check the reviewed JSON, local DATABASE_URL, and applied migrations. No partial seed was committed.',
    )
    process.exitCode = 1
  } finally {
    await closeDatabase()
  }
}
