import { and, eq } from 'drizzle-orm'
import { user } from '../../auth/server/schema.ts'
import { eventLog } from '../../../server/events/schema.ts'
import { postingRestriction } from '../../../server/participation/schema.ts'
import type { FeedbackTransaction } from './common/database.ts'
import { defaultFeedbackTags } from './posts/tags.ts'
import { feedbackComment, feedbackPost, feedbackPostTag, feedbackTag } from './schema.ts'

function demoId(number: number) {
  return `eeb00000-0000-4000-8000-${number.toString().padStart(12, '0')}`
}

export const moderationDemoUsers = [
  { id: 'opine-example-avery', name: 'Avery', label: 'banned, content archived' },
  { id: 'opine-example-casey', name: 'Casey', label: 'banned, content retained' },
  { id: 'opine-example-jordan', name: 'Jordan', label: 'temporarily timed out' },
] as const
export const moderationDemoPostIds = [demoId(1), demoId(2), demoId(3), demoId(4)] as const
export const moderationDemoCommentId = demoId(100)

// Called inside the seed transaction/advisory lock. Never reapply a restriction that a
// reviewer lifted, extend an existing timeout, or replenish content after a later edit.
export async function seedModerationExamples(transaction: FeedbackTransaction, now: number) {
  const at = (hoursAgo: number) => new Date(now - hoursAgo * 60 * 60 * 1000)
  const topic = defaultFeedbackTags.find((candidate) => candidate.name === 'General game feedback')!
  const [availableTopic] = await transaction
    .select()
    .from(feedbackTag)
    .where(and(eq(feedbackTag.id, topic.id), eq(feedbackTag.isActive, true)))
  if (
    !availableTopic ||
    availableTopic.templateKey !== topic.templateKey ||
    availableTopic.templateVersion !== topic.templateVersion
  )
    return 0

  const createdUsers = await transaction
    .insert(user)
    .values(
      moderationDemoUsers.map((account) => ({
        id: account.id,
        name: account.name,
        email: `${account.id}@example.invalid`,
        createdAt: at(14 * 24),
        updatedAt: at(14 * 24),
      })),
    )
    .onConflictDoNothing()
    .returning({ id: user.id })
  for (const [index, account] of moderationDemoUsers.entries()) {
    if (!createdUsers.some((created) => created.id === account.id)) continue
    const kind = index === 2 ? 'timeout' : 'ban'
    const expiresAt = kind === 'timeout' ? new Date(now + 7 * 24 * 60 * 60 * 1000) : null
    await transaction
      .insert(postingRestriction)
      .values({ userId: account.id, kind, expiresAt, version: 1 })
    // Explicitly illustrative system records, not invented actions by a real manager.
    await transaction.insert(eventLog).values({
      id: demoId(500 + index),
      actorId: null,
      targetUserId: account.id,
      createdAt: at(1),
      eventType: kind === 'timeout' ? 'user.timed_out' : 'user.banned',
      details: {
        targetUserId: account.id,
        interventionId: demoId(900 + index),
        note: `Demo fixture: ${account.label}.`,
        from: null,
        to: kind,
        expiresAt: expiresAt?.toISOString() ?? null,
      },
    })
  }
  const examples = [
    {
      author: moderationDemoUsers[0].id,
      title: 'Archived demo: repeated off-topic promotion',
      archived: true,
    },
    {
      author: moderationDemoUsers[0].id,
      title: 'Archived demo: duplicate promotional post',
      archived: true,
    },
    {
      author: moderationDemoUsers[1].id,
      title: 'Banned author demo: feedback kept visible',
      archived: false,
    },
    {
      author: moderationDemoUsers[2].id,
      title: 'Timeout demo: making group invitations clearer',
      archived: false,
    },
  ]
  let createdPosts = 0
  for (const [index, example] of examples.entries()) {
    const postId = moderationDemoPostIds[index]!
    const [post] = await transaction
      .insert(feedbackPost)
      .values({
        id: postId,
        authorId: example.author,
        title: example.title,
        description: example.archived
          ? 'Local moderation sample: this deliberately off-topic promotional feedback is archived. Its original text is retained for moderator inspection.'
          : 'Local moderation sample: this feedback remains readable even though its author cannot currently participate. Other members can still discuss it.',
        classification: {
          primaryTopicId: topic.id,
          relatedTopicIds: [],
          intent: 'experience',
          templateKey: topic.templateKey,
          templateVersion: topic.templateVersion,
          details: {},
        },
        createdAt: at(48 + index),
        updatedAt: at(48 + index),
        archivedAt: example.archived ? at(1) : null,
      })
      .onConflictDoNothing()
      .returning({ id: feedbackPost.id })
    if (!post) continue
    createdPosts++
    await transaction.insert(feedbackPostTag).values({ postId, tagId: topic.id })
    if (example.archived) {
      await transaction.insert(eventLog).values({
        id: demoId(600 + index),
        eventType: 'post.archived',
        actorId: null,
        targetUserId: example.author,
        createdAt: at(1),
        details: {
          postId,
          targetUserId: example.author,
          interventionId: demoId(900),
          note: 'Demo fixture: archived promotional post; content remains stored.',
        },
      })
    }
    if (index === 3) {
      await transaction.insert(feedbackComment).values([
        {
          id: moderationDemoCommentId,
          postId,
          authorId: moderationDemoUsers[0].id,
          type: 'discussion',
          body: 'Local moderation sample: an archived off-topic promotional comment.',
          createdAt: at(24),
          archivedAt: at(1),
        },
        {
          id: demoId(101),
          postId,
          authorId: 'opine-example-alex',
          type: 'context',
          body: 'A clearer invitation message would help when I join a group during a busy fight.',
          createdAt: at(20),
        },
      ])
      await transaction.insert(eventLog).values({
        id: demoId(700),
        eventType: 'comment.archived',
        actorId: null,
        targetUserId: moderationDemoUsers[0].id,
        createdAt: at(1),
        details: {
          postId,
          commentId: moderationDemoCommentId,
          targetUserId: moderationDemoUsers[0].id,
          interventionId: demoId(900),
          note: 'Demo fixture: removed an off-topic comment without hiding the feedback.',
        },
      })
    }
  }
  return createdPosts
}
