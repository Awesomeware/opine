import type { Meta, StoryObj } from '@storybook/vue3-vite'
import FeedbackClassification from './FeedbackClassification.vue'
const meta = {
  title: 'Feedback/Classification',
  component: FeedbackClassification,
  args: {
    classification: {
      gameId: 'eqlegends',
      topicId: 'abilities',
      intent: 'adjust',
      details: { names: ['Moonfire', 'Sunbeam'], classes: 'Druid / Wizard' },
    },
  },
} satisfies Meta<typeof FeedbackClassification>
export default meta
type Story = StoryObj<typeof meta>
export const Full: Story = {}
export const Compact: Story = { args: { compact: true } }

export const FilterLinks: Story = {
  args: { topicHref: '/feedback?topics=abilities', intentHref: '/feedback?intents=adjust' },
}
