import { storyInput } from '../../../../.storybook/test-input'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import OptionInput from './OptionInput.vue'

const meta = {
  title: 'UI/OptionInput',
  component: OptionInput,
  args: {
    label: 'Destination',
    options: [
      'Library',
      'Library Annex',
      'Museum',
      'Park',
      'The long riverside walking route and nature reserve',
      'Theater',
      'Zoo',
      'library',
    ],
    modelValue: [],
  },
  render: (args) => ({
    components: { OptionInput },
    setup() {
      args = storyInput(args)
      const entries = ref([...args.modelValue])
      const pending = ref(false)
      const invalid = ref(false)
      const submits = ref(0)
      return { args, entries, pending, invalid, submits }
    },
    template: `
      <form style="max-width: 36rem" @submit.prevent="submits++">
        <label><input type="checkbox" /> Previous control</label>
        <OptionInput v-bind="args" v-model="entries" @pending="pending = $event" @invalid="invalid = $event" />
        <button type="button">Next control</button>
        <p data-testid="selection">{{ JSON.stringify(entries) }}</p>
        <p data-testid="pending">Pending: {{ pending }}</p>
        <p data-testid="invalid">Invalid: {{ invalid }}</p>
        <p data-testid="submits">Submits: {{ submits }}</p>
      </form>
    `,
  }),
} satisfies Meta<typeof OptionInput>
export default meta
type Story = StoryObj<typeof meta>

export const Single: Story = {}
export const Multiple: Story = { args: { label: 'Destinations', multiple: true, limit: 2 } }
export const Narrow: Story = {
  args: {
    multiple: true,
    modelValue: ['The long riverside walking route and nature reserve', 'Museum'],
  },
  decorators: [() => ({ template: '<div style="max-width: 240px"><story /></div>' })],
}
export const Disabled: Story = { args: { disabled: true, modelValue: ['Museum'] } }
export const Empty: Story = { args: { options: [] } }
export const Legacy: Story = { args: { multiple: true, modelValue: ['Old destination', 'Museum'] } }
export const OverLimit: Story = {
  args: { multiple: true, limit: 1, modelValue: ['Library', 'Museum'] },
}
export const Scrollable: Story = {
  args: { options: Array.from({ length: 30 }, (_, index) => `Destination ${index + 1}`) },
}
