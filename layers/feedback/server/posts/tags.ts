import { asc, eq, inArray, sql } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { FeedbackTag } from '../../shared/posts/contracts.ts'
import type { TagEditInput, TagInput } from '../../shared/posts/tag-input.ts'
import { feedbackPost, feedbackPostTag, feedbackTag } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import type { FeedbackTransaction } from '../common/database.ts'

export const defaultFeedbackTags = [
  { name: 'Gameplay', icon: '🕹️' },
  { name: 'UI', icon: '💻' },
  { name: 'Class Specific', icon: '🧙' },
  { name: 'Combat', icon: '⚔️' },
  { name: 'Marketplace', icon: '🛍️' },
  { name: 'Items', icon: '🏹' },
  { name: 'Zones', icon: '🗺️' },
  { name: 'Visuals', icon: '👁️' },
  { name: 'Audio', icon: '🔊' },
  { name: 'Events', icon: '🎉' },
  { name: 'Spells/Abilities', icon: '🪄' },
  { name: 'Quests', icon: '📜' },
  { name: 'Other', icon: '👉' },
].map((tag, index) => ({
  id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  ...tag,
}))
export function listTags() {
  return getDatabase()
    .select()
    .from(feedbackTag)
    .orderBy(asc(sql`lower(${feedbackTag.name})`), asc(feedbackTag.id))
}
// Correlated aggregation is part of the post SELECT, preserving a single text/tag snapshot.
export const postTagsField = sql<
  FeedbackTag[]
>`coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'icon', t.icon, 'isActive', t.is_active, 'version', t.version) order by lower(t.name), t.id) from feedback_post_tag pt join feedback_tag t on t.id = pt.tag_id where pt.post_id = ${feedbackPost.id}), '[]'::jsonb)`
function rethrowTagConflict(error: unknown): never {
  const cause = error instanceof Error && 'cause' in error ? error.cause : error
  if (cause && typeof cause === 'object' && 'code' in cause && cause.code === '23505') {
    throw new FeedbackWriteError(409, 'A tag with that name already exists.')
  }
  throw error
}

export async function createTag(input: TagInput, actorId: string | null) {
  try {
    return await getDatabase().transaction(async (transaction) => {
      const [tag] = await transaction
        .insert(feedbackTag)
        .values(input)
        .returning({ id: feedbackTag.id, version: feedbackTag.version })
      await appendEvent(transaction, {
        type: 'tag.created',
        actorId,
        details: { tagId: tag!.id, version: tag!.version },
      })
      return tag!
    })
  } catch (error) {
    rethrowTagConflict(error)
  }
}

export async function updateTag(tagId: string, input: TagEditInput, actorId: string | null) {
  try {
    return await getDatabase().transaction(async (transaction) => {
      const [tag] = await transaction
        .select()
        .from(feedbackTag)
        .where(eq(feedbackTag.id, tagId))
        .for('update')
      if (!tag) throw new FeedbackWriteError(404, 'Tag not found.')
      if (tag.version !== input.version) {
        throw new FeedbackWriteError(
          409,
          'This tag has changed. Review the latest version before saving.',
        )
      }
      const changes = {
        name: input.name,
        isActive: input.isActive,
        icon: input.icon === undefined ? tag.icon : input.icon,
      }
      if (
        tag.name === changes.name &&
        tag.isActive === changes.isActive &&
        tag.icon === changes.icon
      ) {
        return { id: tag.id, version: tag.version }
      }
      const [updated] = await transaction
        .update(feedbackTag)
        .set({ ...changes, version: tag.version + 1 })
        .where(eq(feedbackTag.id, tagId))
        .returning({ id: feedbackTag.id, version: feedbackTag.version })
      const changedFields = (['name', 'isActive', 'icon'] as const).filter(
        (field) => tag[field] !== changes[field],
      )
      await appendEvent(transaction, {
        type: 'tag.updated',
        actorId,
        details: { tagId, version: updated!.version, changedFields },
      })
      return updated!
    })
  } catch (error) {
    rethrowTagConflict(error)
  }
}

export async function replacePostTags(
  transaction: FeedbackTransaction,
  postId: string,
  tagIds: string[],
  previous: string[] = [],
) {
  if (tagIds.length) {
    const tags = await transaction
      .select()
      .from(feedbackTag)
      .where(inArray(feedbackTag.id, tagIds))
      .orderBy(asc(feedbackTag.id))
      .for('share')
    if (
      tags.length !== tagIds.length ||
      tags.some((tag) => !tag.isActive && !previous.includes(tag.id))
    ) {
      throw new FeedbackWriteError(
        400,
        'Choose active tags. Unavailable tags already attached may be kept or removed.',
      )
    }
  }
  await transaction.delete(feedbackPostTag).where(eq(feedbackPostTag.postId, postId))
  if (tagIds.length) {
    await transaction.insert(feedbackPostTag).values(tagIds.map((tagId) => ({ postId, tagId })))
  }
}
