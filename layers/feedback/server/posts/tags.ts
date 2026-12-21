import { asc, eq, inArray, sql } from 'drizzle-orm'
import { appendEvent } from '../../../../server/events/repository.ts'
import { getDatabase } from '../../../../server/db/index.ts'
import type { FeedbackTag } from '../../shared/posts/contracts.ts'
import type { TagEditInput, TagInput } from '../../shared/posts/tag-input.ts'
import { feedbackPost, feedbackPostTag, feedbackTag } from '../schema.ts'
import { FeedbackWriteError } from '../common/errors.ts'
import type { FeedbackTransaction } from '../common/database.ts'

export const defaultFeedbackTags = [
  ['Classes, builds, spells and abilities', '🪄', 'character', 'abilities'],
  ['Items and equipment', '🏹', 'character', 'items'],
  ['Zones, NPCs, and encounters', '🗺️', 'world', 'encounters'],
  ['Quests and other content', '📜', 'world', 'quests'],
  ['Progression and rewards', '📈', 'world', 'progression'],
  ['Crafting, trading, and economy', '🛠️', 'world', 'economy'],
  ['Social and group play', '👥', 'world', 'social'],
  ['Events', '🎉', 'world', 'events'],
  ['Interface and controls', '💻', 'experience', 'interface'],
  ['Accessibility', '♿', 'experience', 'accessibility'],
  ['Performance and stability', '⚡', 'experience', 'performance'],
  ['Art, audio, and world presentation', '🎨', 'experience', 'presentation'],
  ['General game feedback', '🎮', 'experience', 'none'],
  ['Communication and community relations', '💬', 'services', 'communication'],
  ['Pricing, shop, and value', '🛍️', 'services', 'pricing'],
  ['Customer service', '🤝', 'services', 'service'],
  ['Fair play and enforcement', '⚖️', 'services', 'enforcement'],
].map(([name, icon, group, templateKey], index) => ({
  // Built-in ID 001 was merged into 002; retain all remaining installation IDs.
  id: `10000000-0000-4000-8000-${String(index + 2).padStart(12, '0')}`,
  name: name!,
  icon: icon!,
  group: group!,
  templateKey: templateKey!,
  templateVersion: 1,
  description: `Feedback about ${name!.toLowerCase()}.`,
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
>`coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'icon', t.icon, 'isActive', t.is_active, 'version', t.version, 'description', t.description, 'group', t."group", 'templateKey', t.template_key, 'templateVersion', t.template_version) order by lower(t.name), t.id) from feedback_post_tag pt join feedback_tag t on t.id = pt.tag_id where pt.post_id = ${feedbackPost.id}), '[]'::jsonb)`
function rethrowTagConflict(error: unknown): never {
  const cause = error instanceof Error && 'cause' in error ? error.cause : error
  if (cause && typeof cause === 'object' && 'code' in cause && cause.code === '23505') {
    throw new FeedbackWriteError(409, 'A topic with that name already exists.')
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
      if (!tag) throw new FeedbackWriteError(404, 'Topic not found.')
      if (tag.version !== input.version) {
        throw new FeedbackWriteError(
          409,
          'This topic has changed. Review the latest version before saving.',
        )
      }
      const changes = {
        name: input.name,
        description: input.description,
        group: input.group,
        templateKey: input.templateKey,
        templateVersion: input.templateVersion,
        isActive: input.isActive,
        icon: input.icon === undefined ? tag.icon : input.icon,
      }
      if (
        Object.entries(changes).every(([key, value]) => tag[key as keyof typeof changes] === value)
      ) {
        return { id: tag.id, version: tag.version }
      }
      const [updated] = await transaction
        .update(feedbackTag)
        .set({ ...changes, version: tag.version + 1 })
        .where(eq(feedbackTag.id, tagId))
        .returning({ id: feedbackTag.id, version: feedbackTag.version })
      const changedFields = (
        [
          'name',
          'isActive',
          'icon',
          'description',
          'group',
          'templateKey',
          'templateVersion',
        ] as const
      ).filter((field) => tag[field] !== changes[field])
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
        'Choose active topics. Unavailable topics already attached may be kept or removed.',
      )
    }
  }
  await transaction.delete(feedbackPostTag).where(eq(feedbackPostTag.postId, postId))
  if (tagIds.length) {
    await transaction.insert(feedbackPostTag).values(tagIds.map((tagId) => ({ postId, tagId })))
  }
}
