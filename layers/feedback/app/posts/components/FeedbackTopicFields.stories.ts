import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import FeedbackTopicFields from './FeedbackTopicFields.vue'

const meta = {
  title: 'Feedback/TopicFields',
  component: FeedbackTopicFields,
  args: {
    modelValue: {
      name: 'Classes, builds, spells and abilities',
      icon: '✨',
      description: 'How spells and abilities feel in play.',
      group: 'character',
      templateKey: 'abilities',
      templateVersion: 1,
    },
  },
  render: (args) => ({
    components: { FeedbackTopicFields },
    setup() {
      const form = ref({ ...args.modelValue })
      return { args, form }
    },
    template: '<FeedbackTopicFields v-bind="args" v-model="form" />',
  }),
} satisfies Meta<typeof FeedbackTopicFields>
export default meta
type Story = StoryObj<typeof meta>
export const Edit: Story = {}
export const Create: Story = {
  args: {
    creating: true,
    modelValue: {
      name: '',
      icon: '',
      description: '',
      group: 'experience',
      templateKey: 'none',
      templateVersion: 1,
    },
  },
}
export const Disabled: Story = { args: { disabled: true } }
export const Narrow: Story = {
  decorators: [() => ({ template: '<div style="max-width:320px"><story /></div>' })],
}
