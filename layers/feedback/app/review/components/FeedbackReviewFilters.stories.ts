import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import FeedbackReviewFilters from './FeedbackReviewFilters.vue'

const meta = {
  title: 'Feedback/ReviewFilters',
  component: FeedbackReviewFilters,
  args: {
    availableTags: [
      { id: 'gameplay', name: 'Gameplay', icon: null, isActive: true, version: 1 },
      { id: 'ui', name: 'UI', icon: null, isActive: true, version: 1 },
    ],
    tags: [],
    queue: 'awaiting_review',
  },
  render: (args) => ({
    components: { FeedbackReviewFilters },
    setup() {
      const tags = ref([...args.tags])
      const queue = ref(args.queue)
      const applied = ref('Filters have not been applied.')
      function apply() {
        applied.value = `Applied: ${queue.value}.`
      }
      return { args, tags, queue, applied, apply }
    },
    template: `<main tabindex="-1"><FeedbackReviewFilters v-bind="args" v-model:tags="tags" v-model:queue="queue" @apply="apply" /><p role="status">{{ applied }}</p></main>`,
  }),
} satisfies Meta<typeof FeedbackReviewFilters>
export default meta
type Story = StoryObj<typeof meta>
export const AwaitingReview: Story = {}
export const NeedsFollowUp: Story = { args: { queue: 'needs_follow_up' } }
export const TagsUnavailable: Story = { args: { tagsUnavailable: true } }
export const Narrow: Story = {
  decorators: [() => ({ template: '<div style="max-width: 320px"><story /></div>' })],
}

export const MultipleTags: Story = { args: { tags: ['gameplay', 'ui'] } }
