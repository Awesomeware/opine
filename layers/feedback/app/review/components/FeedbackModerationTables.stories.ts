import { storyInput } from '../../../../../.storybook/test-input'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { computed, ref } from 'vue'
import type {
  ModerationOverview,
  ModerationEvent,
} from '../../../shared/review/moderation-contracts'
import FeedbackModerationUserTable from './FeedbackModerationUserTable.vue'
import FeedbackModerationFeedbackTable from './FeedbackModerationFeedbackTable.vue'
import FeedbackModerationEventTable from './FeedbackModerationEventTable.vue'

const users: ModerationOverview['users'] = Array.from({ length: 25 }, (_, index) => ({
  userId: `member-${String(index + 1).padStart(3, '0')}`,
  name:
    index === 0
      ? 'Avery'
      : index === 3
        ? 'A very long community display name with several words'
        : `Member ${String(index + 1).padStart(2, '0')}`,
  protected: false,
  version: 1,
  restriction:
    index % 3 === 0
      ? { kind: 'ban', expiresAt: null }
      : index % 3 === 1
        ? { kind: 'timeout', expiresAt: '2027-01-15T13:30:00Z' }
        : null,
  totalActions: index === 0 ? 1042 : 40 - index,
  timeoutCount: index % 9,
  banCount: index % 3,
}))
const feedback: ModerationOverview['feedback'] = [
  {
    postId: 'post-a',
    publicId: 'feedback-a',
    title: 'Group invitations are easy to miss during combat',
    archived: false,
    count: 28,
  },
  {
    postId: 'post-b',
    publicId: 'feedback-b',
    title: 'A deleted feedback title kept available for moderator inspection',
    archived: true,
    count: 7,
  },
  { postId: 'post-c', publicId: null, title: null, archived: false, count: 1 },
]
const events: ModerationEvent[] = [
  {
    id: 'event-1',
    createdAt: '2026-12-19T13:20:00Z',
    eventType: 'user.banned',
    actor: { id: 'cm-1', name: 'Morgan' },
    target: { id: 'member-001', name: 'Avery' },
    post: { id: 'post-a', publicId: 'feedback-a', title: feedback[0]!.title!, archived: false },
    details: {
      interventionId: '00000000-0000-4000-8000-000000000001',
      note: 'Repeated promotional posts after a warning.\nReviewed the preceding conversation before applying the ban.',
      from: 'timeout',
      to: 'ban',
    },
  },
  {
    id: 'event-2',
    createdAt: '2026-12-19T12:15:00Z',
    eventType: 'user.timed_out',
    actor: { id: 'cm-1', name: 'Morgan' },
    target: { id: 'member-002', name: 'Casey' },
    post: null,
    details: { expiresAt: '2026-12-26T12:15:00Z', to: 'timeout' },
  },
  {
    id: 'event-3',
    createdAt: '2026-12-19T12:10:00Z',
    eventType: 'post.archived',
    actor: null,
    target: null,
    post: null,
    details: { postId: 'hidden-post' },
  },
]

const meta = {
  title: 'Feedback/Moderation tables',
  parameters: { layout: 'fullscreen' },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Users: Story = {
  render: () => ({
    components: { FeedbackModerationUserTable },
    setup() {
      const sort = ref<'actions' | 'timeouts' | 'bans'>('actions')
      const selected = ref('')
      const rows = computed(() => {
        const field =
          sort.value === 'actions'
            ? 'totalActions'
            : sort.value === 'timeouts'
              ? 'timeoutCount'
              : 'banCount'
        return [...storyInput({ users }).users].sort(
          (a, b) => b[field] - a[field] || a.userId.localeCompare(b.userId),
        )
      })
      return { sort, selected, rows }
    },
    template: `<div style="padding: 1rem; max-width: 80rem; margin: auto">
      <FeedbackModerationUserTable :users="rows" :sort="sort" @sort="sort = $event" @drilldown="selected = $event.name">
        <template #menu="{ user }"><button :aria-label="'Moderate ' + user.name">…</button></template>
      </FeedbackModerationUserTable>
      <p role="status">{{ selected ? 'Selected ' + selected : '' }}</p>
    </div>`,
  }),
}
export const Feedback: Story = {
  render: () => ({
    components: { FeedbackModerationFeedbackTable },
    setup() {
      const selected = ref('')
      return { feedback: storyInput({ feedback }).feedback, selected }
    },
    template: `<div style="padding: 1rem; max-width: 80rem; margin: auto">
      <FeedbackModerationFeedbackTable :feedback="feedback" :show-deleted="true" @drilldown="selected = 'History ' + $event.postId" @inspect="selected = 'Inspect ' + $event" />
      <p role="status">{{ selected }}</p>
    </div>`,
  }),
}
export const Events: Story = {
  render: () => ({
    components: { FeedbackModerationEventTable },
    setup: () => storyInput({ events }),
    template: `<div style="padding: 1rem; max-width: 80rem; margin: auto"><FeedbackModerationEventTable :events="events" /></div>`,
  }),
}
export const Empty: Story = {
  render: () => ({
    components: {
      FeedbackModerationUserTable,
      FeedbackModerationFeedbackTable,
      FeedbackModerationEventTable,
    },
    template: `<div style="padding: 1rem; display: grid; gap: 1rem">
      <FeedbackModerationUserTable :users="[]" sort="actions" />
      <FeedbackModerationFeedbackTable :feedback="[]" :show-deleted="false" />
      <FeedbackModerationEventTable :events="[]" />
    </div>`,
  }),
}
