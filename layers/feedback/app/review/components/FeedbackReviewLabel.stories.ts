import { ref } from 'vue'
import Notice from '../../../../ui/app/components/Notice.vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import FeedbackReviewLabel from './FeedbackReviewLabel.vue'
import type { ReviewLabel } from '../../../shared/review/private-contracts'

const meta = {
  title: 'Feedback/ReviewLabel',
  component: FeedbackReviewLabel,
  args: { review: { label: null, commentsSinceResponse: null } },
  render: (args) => ({
    components: { FeedbackReviewLabel },
    setup() {
      const review = ref({ ...args.review })
      function change(label: ReviewLabel | null) {
        review.value = { ...review.value, label }
      }
      return { args, review, change }
    },
    template: '<FeedbackReviewLabel v-bind="args" :review="review" @change="change" />',
  }),
} satisfies Meta<typeof FeedbackReviewLabel>
export default meta
type Story = StoryObj<typeof meta>
export const Unlabelled: Story = {}
export const NeedsAction: Story = {
  args: { review: { label: 'needs_action', commentsSinceResponse: 12 } },
}
export const Resolved: Story = { args: { review: { label: 'resolved', commentsSinceResponse: 0 } } }
export const Saving: Story = { args: { busy: true } }
export const SaveFailed: Story = {
  args: { review: { label: 'needs_action', commentsSinceResponse: 12 } },
  render: (args) => ({
    components: { FeedbackReviewLabel, Notice },
    setup: () => ({ args }),
    template:
      '<FeedbackReviewLabel v-bind="args" /><Notice role="alert">Unable to save the label. The confirmed label is preserved.</Notice>',
  }),
}
