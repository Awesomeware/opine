import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import GroupedChoice from './GroupedChoice.vue'
const meta = {
  title: 'UI/GroupedChoice',
  component: GroupedChoice,
  args: {
    label: 'Choose a destination',
    modelValue: '',
    searchable: true,
    options: [
      {
        value: 'library',
        label: 'Library',
        description: 'Read, study and discover.',
        group: 'Indoors',
      },
      {
        value: 'museum',
        label: 'Museum',
        description: 'Explore the collection.',
        group: 'Indoors',
      },
      { value: 'park', label: 'Park', group: 'Outdoors' },
      { value: 'garden', label: 'Garden (closed)', group: 'Outdoors', disabled: true },
    ],
  },
  render: (args) => ({
    components: { GroupedChoice },
    setup() {
      const selected = ref(args.modelValue)
      return { args, selected }
    },
    template: '<GroupedChoice v-bind="args" v-model="selected" />',
  }),
} satisfies Meta<typeof GroupedChoice>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Collapsible: Story = { args: { collapsible: true } }
export const CollapsibleDisabled: Story = {
  args: { collapsible: true, disabled: true, modelValue: 'library' },
}
export const Error: Story = { args: { error: 'Choose a destination.' } }
export const Disabled: Story = { args: { disabled: true, modelValue: 'library' } }

export const Compact: Story = {
  args: {
    searchable: false,
    compact: true,
    options: [
      { value: 'library', label: 'Library', description: 'Read, study and discover.' },
      { value: 'museum', label: 'Museum', description: 'Explore the collection.' },
      { value: 'park', label: 'Park', description: 'Enjoy the outdoors.' },
    ],
  },
}
export const Scrollable: Story = {
  args: {
    options: Array.from({ length: 20 }, (_, index) => ({
      value: `place-${index}`,
      label: `Destination ${index + 1}`,
      description: 'An example destination.',
    })),
  },
}
