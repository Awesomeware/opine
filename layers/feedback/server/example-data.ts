import { and, eq, sql } from 'drizzle-orm'
import { seedModerationExamples } from './example-moderation.ts'
import { defaultFeedbackTags } from './posts/tags.ts'
import { getDatabase } from '../../../server/db/index.ts'
import { user, userRole } from '../../auth/server/schema.ts'
import type { FeedbackIntent } from '../shared/posts/classification.ts'
import type { CommentType } from '../shared/discussion/contribution-types.ts'
import {
  feedbackComment,
  feedbackFollow,
  feedbackNotification,
  feedbackOfficialResponse,
  feedbackPost,
  feedbackTag,
  feedbackPostTag,
  feedbackReaction,
  feedbackReview,
} from './schema.ts'

// Reserved identifiers let repeated runs preserve existing examples and user edits.
function exampleId(number: number) {
  return `eea00000-0000-4000-8000-${number.toString().padStart(12, '0')}`
}
// Keep the original three IDs and reserve 4–6 for local manager demonstrations.
export const examplePostIds = [
  exampleId(1),
  exampleId(2),
  exampleId(3),
  exampleId(7),
  exampleId(8),
  exampleId(9),
  exampleId(10),
] as const
const players = ['opine-example-alex', 'opine-example-sam', 'opine-example-riley'] as const
const manager = 'opine-example-morgan'
type ExampleComment = { type: CommentType; body: string }
type ExampleResponse = { body: string }
type ExamplePost = {
  number: number
  title: string
  description: string
  topic: string
  intent: FeedbackIntent
  details: Record<string, string | string[]>
  comments: ExampleComment[]
  responses: ExampleResponse[]
  locked?: boolean
  followUp?: ExampleComment
}
// Illustrative reports based on player examples, not verified game behavior.
const examples: ExamplePost[] = [
  {
    number: 1,
    title: 'Druid HoT will not cast on a player after healing a pet',
    description:
      'If I cast a druid heal-over-time spell on a pet first, I cannot then cast it on a player. Switching targets should let me heal the player, but the second cast fails. This makes it awkward to keep both the pet and its owner alive.',
    topic: 'Classes, builds, spells and abilities',
    intent: 'broken',
    details: {
      names: ['Druid heal-over-time line'],
      classes: 'Druid',
      reproduction:
        'Cast a druid HoT on a pet, target a player, then try casting the same HoT on that player.',
    },
    comments: [
      {
        type: 'same_experience',
        body: 'The order matters in this report: pet first, then player. It would help to compare that with casting on the player first.',
      },
      {
        type: 'discussion',
        body: 'Does the player already have another HoT active when the cast fails?',
      },
      {
        type: 'suggestion',
        body: 'Try the same sequence with a different pet owner to narrow down whether the target or the existing buff is involved.',
      },
    ],
    responses: [
      {
        body: 'Example team response: we would start by checking the pet-to-player targeting sequence and the active buffs on both targets.',
      },
      {
        body: 'Example team follow-up: please include the exact HoT rank and any failure message when adding reproduction details. This is a sample response, not confirmation of a fix.',
      },
    ],
  },
  {
    number: 2,
    title: 'Thrash goes on cooldown when used while stunned',
    description:
      'Pressing Thrash while stunned puts the ability on cooldown even though I cannot use it. I expect the activation to be rejected without spending the cooldown, so the ability is still available when the stun ends.',
    topic: 'Classes, builds, spells and abilities',
    intent: 'broken',
    details: {
      names: ['Thrash'],
      reproduction:
        'Have Thrash ready, become stunned, press Thrash during the stun, then check its cooldown after the stun ends.',
    },
    comments: [
      {
        type: 'context',
        body: 'Losing the cooldown is especially frustrating when I am pressing the ability as the stun wears off.',
      },
      {
        type: 'discussion',
        body: 'Does the cooldown start if you press it once, or only when repeatedly pressing the hotkey?',
      },
    ],
    responses: [
      {
        body: 'Example team response: the useful comparison here is whether the ability actually activates before the cooldown starts. We would investigate both single presses and repeated input.',
      },
    ],
  },
  {
    number: 3,
    title: 'Remove the melee damage cap at level 30 and below',
    description:
      'The melee damage cap at level 30 and below makes weapon upgrades feel less useful than they should. Ranged auto-attacks do not seem to hit the same restriction. I would like the melee cap removed so the two approaches are treated consistently while levelling.',
    topic: 'Classes, builds, spells and abilities',
    intent: 'adjust',
    details: { classes: 'Melee builds', level: '30 and below' },
    comments: [
      {
        type: 'different_view',
        body: 'I agree upgrades should matter, but I would compare low-level weapons and heavily upgraded gear separately before removing the cap entirely.',
      },
      {
        type: 'suggestion',
        body: 'Compare melee and ranged auto-attack damage at the same level with similar gear investment.',
      },
    ],
    responses: [],
  },
  {
    number: 7,
    title: 'A PoH dungeon crawl takes too long for one evening',
    description:
      'A full PoH crawl asks for more uninterrupted time than our group can usually manage. By the later part of the run, people need to leave even when the group is doing well. I would like the pacing reviewed so we can make meaningful progress in a shorter session without losing the dungeon-crawl feel.',
    topic: 'Zones, NPCs, and encounters',
    intent: 'adjust',
    details: { zone: 'PoH', aspect: 'Other' },
    comments: [
      {
        type: 'context',
        body: 'The problem for our group is the overall commitment, not one particular fight. Travel, clearing and recovering between pulls all add up.',
      },
      {
        type: 'different_view',
        body: 'I enjoy a long crawl when we plan for it. Shorter routes or natural stopping points would suit me better than making every encounter quicker.',
      },
    ],
    responses: [],
  },
  {
    number: 8,
    title: 'Checkmate feels far too rare in Nek Castle',
    description:
      'We have been running Nek Castle for Checkmate and the drop feels extremely rare. It might be around 1%, or even less, but that is a guess from our runs rather than a measured drop rate. Please review whether the reward is meant to take this much repetition.',
    topic: 'Zones, NPCs, and encounters',
    intent: 'adjust',
    details: { zone: 'Nek Castle', aspect: 'Drops' },
    comments: [
      {
        type: 'discussion',
        body: 'How many eligible kills have you recorded? A run count and a drop count would help separate a low rate from a particularly unlucky streak.',
      },
      {
        type: 'suggestion',
        body: 'A longer-term way to work towards the item could soften the worst dry streaks without making every run a guaranteed drop.',
      },
    ],
    responses: [],
  },
  {
    number: 9,
    title: 'Harm Touch feels too weak at level 40 and below',
    description:
      'On a shadowknight at level 40 and below, Harm Touch does not feel worth using. The impact is too small for an ability that should be a memorable part of the class. Please look at its lower-level scaling rather than judging it only by how it performs later on.',
    topic: 'Classes, builds, spells and abilities',
    intent: 'adjust',
    details: { names: ['Harm Touch'], classes: 'Shadowknight', level: '40 and below' },
    comments: [
      {
        type: 'context',
        body: 'I would like to see comparisons at several levels below 40. An ability can feel fine at the top of that range and disappointing just after learning it.',
      },
      {
        type: 'different_view',
        body: 'A shorter reuse time might make it more useful while levelling, even without a large damage increase.',
      },
    ],
    responses: [],
  },
  {
    number: 10,
    title: 'Rampage cooldown will not reduce below 60 seconds',
    description:
      'Effects that reduce the cooldown of Rampage do not seem to bring it below 60 seconds. If there is an intended minimum, it needs to be clear; otherwise it looks as though some cooldown reduction is being ignored.',
    topic: 'Classes, builds, spells and abilities',
    intent: 'broken',
    details: {
      names: ['Rampage'],
      reproduction:
        'Apply cooldown-reduction effects that should bring Rampage below 60 seconds, use Rampage, and compare the actual reuse time with the expected reduction.',
    },
    comments: [
      {
        type: 'discussion',
        body: 'Which cooldown-reduction effects are active? Listing them separately would help identify whether one modifier is being ignored.',
      },
      {
        type: 'context',
        body: 'It is worth checking the actual time until the next use as well as the displayed timer.',
      },
    ],
    responses: [],
  },
]

export const localDemoPostIds = [exampleId(4), exampleId(5), exampleId(6)] as const
const localExamples: ExamplePost[] = [
  {
    number: 4,
    title: 'Show the remaining duration of my druid HoT on group members',
    description:
      'When healing a group, I want to see which players still have my HoT and when it will expire. That would make it easier to refresh it deliberately instead of guessing during a busy pull.',
    topic: 'Interface and controls',
    intent: 'suggest',
    details: {},
    comments: [
      {
        type: 'suggestion',
        body: 'A small remaining-duration indicator on the group frame would be enough for me.',
      },
    ],
    responses: [],
  },
  {
    number: 5,
    title: 'Make Rampage cooldown modifiers easier to understand',
    description:
      'The ability display should explain which cooldown reductions affect Rampage and whether there is a minimum reuse time. I cannot tell whether my build is working as intended from the current timer alone.',
    topic: 'Classes, builds, spells and abilities',
    intent: 'adjust',
    details: { names: ['Rampage'] },
    comments: [
      {
        type: 'suggestion',
        body: 'Show the base reuse time and the final value after modifiers in the tooltip.',
      },
    ],
    responses: [
      {
        body: 'Example team response: a base-and-modified cooldown display could make this easier to understand. This sample demonstrates a discussion with an official response.',
      },
    ],
    followUp: {
      type: 'discussion',
      body: 'Would that also explain the apparent 60-second minimum? Showing the modifiers without the minimum would still leave me unsure.',
    },
  },
  {
    number: 6,
    title: 'Keep the atmosphere of Nek Castle when reviewing its rewards',
    description:
      'I enjoy the atmosphere and the feeling of exploring Nek Castle. If its drops are adjusted, please keep the dungeon itself worth exploring rather than turning it into a quick stop for one item.',
    topic: 'Zones, NPCs, and encounters',
    intent: 'praise',
    details: { zone: 'Nek Castle', aspect: 'Other' },
    comments: [
      {
        type: 'context',
        body: 'The setting is a big part of why our group keeps going back, even when we leave without Checkmate.',
      },
    ],
    responses: [
      {
        body: 'Example team response: this sample discussion is closed for now. A manager can reopen it to try the moderation controls.',
      },
    ],
    locked: true,
  },
]

/** Add examples without overwriting existing posts, people or roles. */
export async function seedExampleData({ localDemo = false }: { localDemo?: boolean } = {}) {
  return getDatabase().transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(hashtext('opine-example-data'))`)
    const now = Date.now()
    const at = (hoursAgo: number) => new Date(now - hoursAgo * 60 * 60 * 1000)
    const createdUsers = await transaction
      .insert(user)
      .values([
        ...players.map((id, index) => ({
          id,
          name: ['Alex', 'Sam', 'Riley'][index]!,
          email: `${id}@example.invalid`,
          createdAt: at(14 * 24),
          updatedAt: at(14 * 24),
        })),
        {
          id: manager,
          name: 'Morgan',
          email: `${manager}@example.invalid`,
          createdAt: at(14 * 24),
          updatedAt: at(14 * 24),
        },
      ])
      .onConflictDoNothing()
      .returning({ id: user.id })
    // No login credentials are created; existing role changes remain untouched.
    if (createdUsers.some(({ id }) => id === manager)) {
      await transaction.insert(userRole).values({ userId: manager, role: 'community-manager' })
    }

    let createdPosts = 0
    const selectedExamples = localDemo ? [...examples, ...localExamples] : examples
    for (const [index, example] of selectedExamples.entries()) {
      const postId = exampleId(example.number)
      const participationIndex = example.number - 1
      const hoursAgo = (selectedExamples.length - index) * 12
      const topic = defaultFeedbackTags.find((tag) => tag.name === example.topic)!
      const [primary] = await transaction
        .select()
        .from(feedbackTag)
        .where(and(eq(feedbackTag.id, topic.id), eq(feedbackTag.isActive, true)))
        .for('share')
      // Do not substitute a different topic or attach details to a changed template.
      if (
        !primary ||
        primary.templateKey !== topic.templateKey ||
        primary.templateVersion !== topic.templateVersion
      )
        continue
      const classification = {
        primaryTopicId: primary.id,
        relatedTopicIds: [],
        intent: example.intent,
        templateKey: primary.templateKey,
        templateVersion: primary.templateVersion,
        details: example.details,
      }
      const [post] = await transaction
        .insert(feedbackPost)
        .values({
          id: postId,
          authorId: players[index % players.length]!,
          title: example.title,
          classification,
          description: example.description,
          desiredImprovement: null,
          lockedAt: example.locked
            ? at(hoursAgo - example.comments.length - example.responses.length - 1)
            : null,
          createdAt: at(hoursAgo),
          updatedAt: at(hoursAgo - example.comments.length - example.responses.length),
        })
        .onConflictDoNothing()
        .returning({ id: feedbackPost.id })
      // Treat each post and its participation as one example; never replenish edited data.
      if (!post) continue
      createdPosts++
      await transaction.insert(feedbackPostTag).values(
        [classification.primaryTopicId, ...classification.relatedTopicIds].map((tagId) => ({
          postId,
          tagId,
        })),
      )
      await transaction
        .insert(feedbackFollow)
        .values(players.map((userId) => ({ postId, userId, createdAt: at(hoursAgo) })))
      await transaction.insert(feedbackComment).values(
        example.comments.map((comment, commentIndex) => ({
          id: exampleId(100 + participationIndex * 10 + commentIndex),
          postId,
          authorId:
            comment.type === 'discussion'
              ? players[index % players.length]!
              : [
                  players[(index + 1) % players.length]!,
                  players[(index + 2) % players.length]!,
                  manager,
                ][commentIndex % 3]!,
          ...comment,
          createdAt: at(hoursAgo - commentIndex - 1),
        })),
      )
      await transaction.insert(feedbackReaction).values(
        players.map((userId, playerIndex) => ({
          postId,
          userId,
          kind: playerIndex === 2 ? ('disagree' as const) : ('agree' as const),
          createdAt: at(hoursAgo - 1),
          updatedAt: at(hoursAgo - 1),
        })),
      )
      for (const [responseIndex, response] of example.responses.entries()) {
        const responseId = exampleId(200 + participationIndex * 10 + responseIndex)
        const createdAt = at(hoursAgo - example.comments.length - responseIndex - 1)
        await transaction.insert(feedbackOfficialResponse).values({
          id: responseId,
          postId,
          authorId: manager,
          body: response.body,
          createdAt,
        })
        await transaction.insert(feedbackNotification).values(
          players.map((userId, playerIndex) => ({
            id: exampleId(300 + participationIndex * 100 + responseIndex * 10 + playerIndex),
            userId,
            responseId,
            createdAt,
          })),
        )
      }
      if (example.responses.length) {
        await transaction.insert(feedbackReview).values({
          postId,
          label: example.followUp ? 'needs_action' : 'resolved',
        })
      }
      if (example.followUp) {
        await transaction.insert(feedbackComment).values({
          id: exampleId(100 + participationIndex * 10 + example.comments.length),
          postId,
          authorId: players[(index + 1) % players.length]!,
          ...example.followUp,
          type: 'discussion',
          createdAt: at(hoursAgo - example.comments.length - example.responses.length - 1),
        })
      }
    }
    if (localDemo) createdPosts += await seedModerationExamples(transaction, now)
    return { createdPosts }
  })
}
