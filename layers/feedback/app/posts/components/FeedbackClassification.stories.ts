import type { Meta, StoryObj } from '@storybook/vue3-vite'
import FeedbackClassification from './FeedbackClassification.vue'
import { classificationTopics } from './classification-story-fixtures'
const meta = {
  title: 'Feedback/Classification',
  component: FeedbackClassification,
  args: {
    topics: classificationTopics,
    classification: {
      primaryTopicId: classificationTopics[0]!.id,
      relatedTopicIds: [classificationTopics[1]!.id],
      intent: 'adjust',
      templateKey: 'abilities',
      templateVersion: 1,
      details: { names: ['Moonfire', 'Sunbeam'], classes: 'Druid / Wizard' },
    },
  },
} satisfies Meta<typeof FeedbackClassification>
export default meta
type Story = StoryObj<typeof meta>
export const Full: Story = {}
export const Compact: Story = { args: { compact: true } }
