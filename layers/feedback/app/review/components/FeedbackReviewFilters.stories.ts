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
    queue: 'all',
    sort: 'oldest',
  },
  render: (args) => ({
    components: { FeedbackReviewFilters },
    setup() {
      const tags = ref([...args.tags])
      const queue = ref(args.queue)
      const sort = ref(args.sort)
      const applied = ref('Filters have not been applied.')
      function apply() {
        applied.value = `Applied: ${queue.value}.`
      }
      return { args, tags, queue, sort, applied, apply }
    },
    template: `<main tabindex="-1"><FeedbackReviewFilters v-bind="args" v-model:tags="tags" v-model:queue="queue" v-model:sort="sort" @apply="apply" /><p role="status">{{ applied }}</p></main>`,
  }),
} satisfies Meta<typeof FeedbackReviewFilters>
export default meta
type Story = StoryObj<typeof meta>
export const AllFeedback: Story = {}
export const NeedsAction: Story = { args: { queue: 'needs_action' } }
export const TagsUnavailable: Story = { args: { tagsUnavailable: true } }
export const Narrow: Story = {
  decorators: [() => ({ template: '<div style="max-width: 320px"><story /></div>' })],
}

export const MultipleTags: Story = { args: { tags: ['gameplay', 'ui'] } }
