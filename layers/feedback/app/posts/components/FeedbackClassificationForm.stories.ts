import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import FeedbackClassificationForm from './FeedbackClassificationForm.vue'
import { emptyClassification } from '../utils/post-editor-input'
const meta = {
  title: 'Feedback/ClassificationForm',
  component: FeedbackClassificationForm,
  args: { modelValue: emptyClassification() },
  render: (args) => ({
    components: { FeedbackClassificationForm },
    setup() {
      const classification = ref({
        ...args.modelValue,
        details: Object.fromEntries(
          Object.entries(args.modelValue.details).map(([key, value]) => [
            key,
            Array.isArray(value) ? [...value] : value,
          ]),
        ),
      })
      return { args, classification }
    },
    template:
      '<FeedbackClassificationForm v-bind="args" v-model="classification"><label>Feedback<textarea rows="4" /></label></FeedbackClassificationForm>',
  }),
} satisfies Meta<typeof FeedbackClassificationForm>
export default meta
type Story = StoryObj<typeof meta>
export const Empty: Story = {}
export const Populated: Story = {
  args: {
    modelValue: {
      gameId: 'eqlegends',
      topicId: 'abilities',
      intent: 'broken',
      details: {
        names: ['Moonfire'],
        classes: 'Druid / Wizard',
      },
    },
  },
}
export const Error: Story = { args: { error: 'Choose a primary topic and intent.' } }
export const Narrow: Story = {
  ...Populated,
  decorators: [() => ({ template: '<div style="max-width:320px"><story /></div>' })],
}
export const Disabled: Story = { args: { ...Populated.args, disabled: true } }

export const Service: Story = {
  args: {
    modelValue: { gameId: 'eqlegends', topicId: 'service', intent: 'experience', details: {} },
  },
}

/** Exercises every game topic through the production form. */
export const AllTopics: Story = {}

export const Zone: Story = {
  args: {
    modelValue: {
      gameId: 'eqlegends',
      topicId: 'encounters',
      intent: 'adjust',
      details: { zone: 'Lake Nerius', names: [] },
    },
  },
}

export const UnavailableContext: Story = {
  args: {
    modelValue: {
      gameId: 'eqlegends',
      topicId: 'abilities',
      intent: 'adjust',
      details: { classes: 'Druid / Retired class' },
    },
  },
}
