import type { Meta, StoryObj } from '@storybook/vue3-vite'
import FeedbackReviewProgress from './FeedbackReviewProgress.vue'
const meta = {
  title: 'Feedback/ReviewProgress',
  component: FeedbackReviewProgress,
  args: {
    review: {
      version: 1,
      reviewedAt: null,
      reviewedBy: null,
      latestCommentId: null,
      needsFollowUp: false,
    },
  },
} satisfies Meta<typeof FeedbackReviewProgress>
export default meta
type Story = StoryObj<typeof meta>
export const AwaitingReview: Story = {}
export const Reviewed: Story = {
  args: { review: { ...meta.args.review, reviewedAt: '2026-11-20T12:00:00Z' } },
}
export const NeedsFollowUp: Story = {
  args: { review: { ...Reviewed.args!.review!, needsFollowUp: true } },
}
export const Saving: Story = { args: { busy: true } }
