import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import FeedbackReviewFilters from './FeedbackReviewFilters.vue'

const meta = {
  title: 'Feedback/ReviewFilters',
  component: FeedbackReviewFilters,
  args: {
    tags: [
      { id: 'gameplay', name: 'Gameplay', icon: null, isActive: true, version: 1 },
      { id: 'ui', name: 'UI', icon: null, isActive: true, version: 1 },
    ],
    tagIds: [],
    status: 'new',
    followUp: false,
  },
  render: (args) => ({
    components: { FeedbackReviewFilters },
    setup() {
      const tagIds = ref([...args.tagIds])
      const status = ref(args.status)
      const followUp = ref(args.followUp)
      const applied = ref('Filters have not been applied.')
      function apply() {
        applied.value = `Applied: ${status.value}, ${followUp.value ? 'needs follow-up' : 'all activity'}.`
      }
      return { args, tagIds, status, followUp, applied, apply }
    },
    template: `<FeedbackReviewFilters v-bind="args" v-model:tag-ids="tagIds" v-model:status="status" v-model:follow-up="followUp" @apply="apply" /><p role="status">{{ applied }}</p>`,
  }),
} satisfies Meta<typeof FeedbackReviewFilters>
export default meta
type Story = StoryObj<typeof meta>
export const AwaitingReview: Story = {}
export const NeedsFollowUp: Story = { args: { status: 'all', followUp: true } }
export const TagsUnavailable: Story = { args: { tagsUnavailable: true } }
export const Narrow: Story = {
  decorators: [() => ({ template: '<div style="max-width: 320px"><story /></div>' })],
}

export const MultipleTags: Story = { args: { tagIds: ['gameplay', 'ui'] } }
