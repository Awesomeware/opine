import type { Meta, StoryObj } from '@storybook/vue3-vite'
import FeedbackResponseIndicator from './FeedbackResponseIndicator.vue'
const meta = {
  title: 'Feedback/ResponseIndicator',
  component: FeedbackResponseIndicator,
  args: { postPublicId: 'grouping1234', responsePublicId: 'response1234' },
} satisfies Meta<typeof FeedbackResponseIndicator>
export default meta
export const Default: StoryObj<typeof meta> = {}
