import { detailTemplates } from '../../../shared/posts/classification'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import FeedbackClassificationForm from './FeedbackClassificationForm.vue'
import { emptyClassification } from '../utils/post-editor-input'
import { classificationTopics } from './classification-story-fixtures'
const meta = {
  title: 'Feedback/ClassificationForm',
  component: FeedbackClassificationForm,
  args: { topics: classificationTopics, modelValue: emptyClassification() },
  render: (args) => ({
    components: { FeedbackClassificationForm },
    setup() {
      const classification = ref({
        ...args.modelValue,
        relatedTopicIds: [...args.modelValue.relatedTopicIds],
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
      primaryTopicId: classificationTopics[0]!.id,
      relatedTopicIds: [],
      intent: 'broken',
      templateKey: 'abilities',
      templateVersion: 1,
      details: {
        names: ['Moonfire'],
        classes: 'Druid / Wizard',
        reproduction: 'Cast while moving.',
        platform: 'Windows',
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

export const StoredServiceTemplate: Story = {
  args: {
    topics: classificationTopics.map((topic) => ({ ...topic, templateKey: 'none' })),
    originalPrimary: classificationTopics[2]!.id,
    originalTemplateKey: 'service',
    originalTemplateVersion: 1,
    modelValue: {
      primaryTopicId: classificationTopics[2]!.id,
      relatedTopicIds: [],
      intent: 'experience',
      templateKey: 'service',
      templateVersion: 1,
      details: { channel: 'Email' },
    },
  },
}

/** Exercises every supported template through the same searchable production form. */
export const AllTemplates: Story = {
  args: {
    topics: detailTemplates.map((template, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      name: template.label,
      description: `Optional context for ${template.label.toLowerCase()}.`,
      group:
        index <= 3 ? 'character' : index <= 8 ? 'world' : index <= 13 ? 'experience' : 'services',
      icon: null,
      isActive: true,
      version: 1,
      templateKey: template.key,
      templateVersion: template.version,
    })),
  },
}
