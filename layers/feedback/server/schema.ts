import type { FeedbackClassification } from '../shared/posts/classification.ts'
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import { user } from '../../auth/server/schema.ts'
import { commentTypes } from '../shared/discussion/contribution-types.ts'
import { reviewLabels } from '../shared/review/private-contracts.ts'
import { createPublicId } from './common/public-id.ts'

export const feedbackPost = pgTable(
  'feedback_post',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    publicId: text('public_id').notNull().$defaultFn(createPublicId),
    authorId: text('author_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    classification: jsonb('classification').$type<FeedbackClassification>().notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    desiredImprovement: text('desired_improvement'),
    editedAt: timestamp('edited_at', { withTimezone: true, precision: 3 }),
    lockedAt: timestamp('locked_at', { withTimezone: true, precision: 3 }),
    archivedAt: timestamp('archived_at', { withTimezone: true, precision: 3 }),
    // Match the precision of JS Date so pagination cursors preserve ordering exactly.
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('feedback_post_public_id_unique').on(table.publicId),
    check(
      'feedback_post_classification_required',
      sql`coalesce(
      jsonb_typeof(${table.classification}) = 'object'
      and jsonb_typeof(${table.classification}->'primaryTopicId') = 'string'
      and (${table.classification}->>'primaryTopicId') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and (${table.classification}->>'intent') in ('adjust', 'suggest', 'broken', 'experience', 'question', 'praise')
      and jsonb_typeof(${table.classification}->'relatedTopicIds') = 'array'
      and jsonb_array_length(${table.classification}->'relatedTopicIds') <= 2
      and jsonb_typeof(${table.classification}->'templateKey') = 'string'
      and char_length(${table.classification}->>'templateKey') > 0
      and jsonb_typeof(${table.classification}->'templateVersion') = 'number'
      and (${table.classification}->>'templateVersion') ~ '^[1-9][0-9]*$'
      and jsonb_typeof(${table.classification}->'details') = 'object', false)`,
    ),
    check('feedback_post_public_id_valid', sql`${table.publicId} ~ '^[A-Za-z0-9_-]{12}$'`),
    index('feedback_post_newest_idx').on(table.createdAt.desc(), table.id.desc()),
    index('feedback_post_author_idx').on(table.authorId),
    check(
      'feedback_post_title_valid',
      sql`char_length(btrim(${table.title})) between 1 and 200 and char_length(${table.title}) <= 200`,
    ),
    check(
      'feedback_post_description_valid',
      sql`char_length(btrim(${table.description})) between 1 and 10000 and char_length(${table.description}) <= 10000`,
    ),
    check(
      'feedback_post_improvement_valid',
      sql`${table.desiredImprovement} is null or (char_length(btrim(${table.desiredImprovement})) between 1 and 5000 and char_length(${table.desiredImprovement}) <= 5000)`,
    ),
  ],
)

// Private manager labels. Public reads must never join or serialize this table.
export const feedbackReviewLabel = pgEnum('feedback_review_label', reviewLabels)
export const feedbackReview = pgTable('feedback_review', {
  postId: uuid('post_id')
    .primaryKey()
    .references(() => feedbackPost.id, { onDelete: 'cascade' }),
  label: feedbackReviewLabel('label'),
})

export const feedbackFollow = pgTable(
  'feedback_follow',
  {
    postId: uuid('post_id')
      .notNull()
      .references(() => feedbackPost.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.userId] }),
    index('feedback_follow_user_idx').on(table.userId),
  ],
)

export const feedbackContributionType = pgEnum('feedback_contribution_type', commentTypes)

export const feedbackComment = pgTable(
  'feedback_comment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    publicId: text('public_id').notNull().$defaultFn(createPublicId),
    postId: uuid('post_id')
      .notNull()
      .references(() => feedbackPost.id, { onDelete: 'restrict' }),
    authorId: text('author_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    body: text('body').notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true, precision: 3 }),
    type: feedbackContributionType('type').notNull(),
    editedAt: timestamp('edited_at', { withTimezone: true, precision: 3 }),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('feedback_comment_public_id_unique').on(table.publicId),
    uniqueIndex('feedback_opinion_author_unique')
      .on(table.postId, table.authorId)
      .where(sql`${table.type} <> 'discussion'`),
    check('feedback_comment_public_id_valid', sql`${table.publicId} ~ '^[A-Za-z0-9_-]{12}$'`),
    check(
      'feedback_comment_body_valid',
      sql`char_length(btrim(${table.body})) between 1 and 10000 and char_length(${table.body}) <= 10000`,
    ),
    index('feedback_comment_chronological_idx').on(table.postId, table.createdAt, table.id),
    index('feedback_comment_type_chronological_idx').on(
      table.postId,
      table.type,
      table.createdAt,
      table.id,
    ),
    index('feedback_comment_author_idx').on(table.authorId),
  ],
)

export const feedbackReactionKind = pgEnum('feedback_reaction_kind', ['agree', 'disagree'])
export const feedbackReaction = pgTable(
  'feedback_reaction',
  {
    postId: uuid('post_id')
      .notNull()
      .references(() => feedbackPost.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: feedbackReactionKind('kind').notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true, precision: 3 }),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.userId] }),
    index('feedback_reaction_user_idx').on(table.userId),
  ],
)

export const feedbackOfficialResponse = pgTable(
  'feedback_official_response',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    publicId: text('public_id').notNull().$defaultFn(createPublicId),
    postId: uuid('post_id')
      .notNull()
      .references(() => feedbackPost.id, { onDelete: 'restrict' }),
    authorId: text('author_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    body: text('body').notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true, precision: 3 }),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('feedback_official_response_public_id_unique').on(table.publicId),
    check(
      'feedback_official_response_public_id_valid',
      sql`${table.publicId} ~ '^[A-Za-z0-9_-]{12}$'`,
    ),
    check(
      'feedback_response_body_valid',
      sql`char_length(btrim(${table.body})) between 1 and 10000 and char_length(${table.body}) <= 10000`,
    ),
    index('feedback_response_chronological_idx').on(table.postId, table.createdAt, table.id),
  ],
)
export const feedbackNotification = pgTable(
  'feedback_notification',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    responseId: uuid('response_id')
      .notNull()
      .references(() => feedbackOfficialResponse.id, { onDelete: 'cascade' }),
    readAt: timestamp('read_at', { withTimezone: true, precision: 3 }),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('feedback_notification_recipient_response_idx').on(table.userId, table.responseId),
    index('feedback_notification_inbox_idx').on(table.userId, table.createdAt, table.id),
  ],
)
export const feedbackTag = pgTable(
  'feedback_tag',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    icon: text('icon'),
    description: text('description').notNull(),
    group: text('group').notNull(),
    templateKey: text('template_key').notNull(),
    templateVersion: integer('template_version').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('feedback_tag_name_unique').on(sql`lower(${table.name})`),
    check(
      'feedback_tag_name_valid',
      sql`char_length(btrim(${table.name})) between 1 and 40 and char_length(${table.name}) <= 40`,
    ),
    check('feedback_tag_version_positive', sql`${table.version} > 0`),
  ],
)
export const feedbackPostTag = pgTable(
  'feedback_post_tag',
  {
    postId: uuid('post_id')
      .notNull()
      .references(() => feedbackPost.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => feedbackTag.id, { onDelete: 'restrict' }),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.tagId] }),
    index('feedback_post_tag_tag_idx').on(table.tagId),
  ],
)
