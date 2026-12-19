# Application event log

`event_log` is an internal, append-only record of successful business mutations. The owning use case appends an event using its existing transaction, so the mutation and event either commit together or both roll back. Unchanged operations and rejected requests do not append events. Reads and marking notifications read are not business events.

The log is not a content revision history, event bus, retry mechanism, or source for rebuilding application state. It does not drive follower notifications. There is no public event endpoint. The CM-only moderation workspace exposes only its typed moderation subset and private moderator notes.

## Schema and actors

| Column           | Definition                                                                        |
| ---------------- | --------------------------------------------------------------------------------- |
| `id`             | UUID primary key                                                                  |
| `created_at`     | Required timestamp with time zone                                                 |
| `event_type`     | Required text event name                                                          |
| `actor_id`       | Nullable text reference to `auth_user.id`, with `ON DELETE RESTRICT`              |
| `target_user_id` | Nullable moderated account reference to `auth_user.id`, with `ON DELETE RESTRICT` |
| `details`        | Required JSONB event metadata                                                     |

Moderated account identity is retained by `target_user_id`; resource and intervention identifiers belong in `details`; there are no `subject_type`, `subject_id`, or `post_id` columns. Indexes on `(created_at, id)` and `(event_type, created_at, id)` support chronological inspection. Moderation adds target/time and source-post/time indexes for its private history queries.

A non-NULL actor is the authenticated internal user responsible for the action. NULL explicitly means a system action, including trusted operator commands without an authenticated application user. Do not create a reserved system account or use `ON DELETE SET NULL`: deleting a human actor must not relabel their history as system activity. The operator account-retention process must preserve this distinction.

## Event vocabulary

| Events                                          | Metadata purpose                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------ |
| `post.created`, `post.edited`                   | Post identity and changed field names where relevant                     |
| `post.locked`, `post.unlocked`, `post.archived` | Post identity                                                            |
| `comment.created`, `comment.edited`             | Post/comment identity and changed field names where relevant             |
| `feedback_review.updated`                       | Post identity and optional private label; manager-only internal metadata |
| `official_response.published`                   | Post and response identity                                               |
| `reaction.changed`                              | Post identity and previous/new reaction, including removal               |
| `post.followed`, `post.unfollowed`              | Post identity                                                            |
| `tag.created`, `tag.updated`                    | Topic identity, version and changed field names where relevant           |
| `role.granted`, `role.revoked`                  | Target user identity and role                                            |

Topic operations retain the internal `tag.created`/`tag.updated` event names. Classification/detail edits record `classification` in changed field names; catalog changes may record description, group and template-reference field names. Neither stores free-text subject/details snapshots.

Details are typed per event in [the server append operation](../server/events/repository.ts), constructed by trusted operations rather than accepted as arbitrary client payloads. Store IDs, versions, changed field names and small facts needed to explain the action. Moderation events may additionally carry a bounded moderator-authored private note, intervention ID, targeted account, source resource and restriction transition. These notes are not copied content snapshots. Do not store post/comment bodies, previous content, secrets, or complete requests. Historical category-change events may remain in existing installations, but no new category events are emitted.

Existing domain records are not retroactively reconstructed into events. Ordinary seeding does not create business events. Local moderation demo fixtures include explicitly labelled illustrative system events so the private history and rankings can be reviewed; these are not attributed to real human actions. Archiving preserves existing event records alongside the hidden content; ordinary queries must not expose the log as a route around archive visibility. Only explicit CM-only Show deleted inspection can reveal retained source content. See [feedback moderation](feedback.md#locking-and-archiving), [transaction boundaries](architecture.md#operations-spanning-capabilities), and [retention](feedback.md#contribution-retention).

## Moderation events

Individual archival uses `comment.archived`, `reaction.archived` and
`official_response.archived`; whole posts retain `post.archived`. Restrictions use
`user.timed_out`, `user.timeout_changed`, `user.timeout_removed`, `user.banned` and
`user.unbanned`. `user.contributions_hidden` summarizes a grouped cleanup and is excluded
from action totals. Events may carry `interventionId`, `targetUserId`, resource IDs,
`note`, `from`, `to`, `expiresAt`, and affected counts. The mutation transaction constructs
this typed metadata; private history projects an explicit whitelist. No previous/current
contribution body is copied into the log. See [moderation rules](feedback.md#individual-moderation-and-posting-restrictions).
