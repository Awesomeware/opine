import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import MultiSelectFilter from './MultiSelectFilter.vue'

const meta = {
  title: 'UI/MultiSelectFilter',
  component: MultiSelectFilter,
  args: {
    label: 'Tags',
    emptyLabel: 'All tags',
    clearLabel: 'Clear tags',
    help: 'Matches any selected tag',
    modelValue: [],
    options: [
      { value: 'gameplay', label: 'Gameplay' },
      { value: 'ui', label: 'UI' },
      { value: 'combat', label: 'Combat' },
    ],
  },
  render: (args) => ({
    components: { MultiSelectFilter },
    setup() {
      const selected = ref([...args.modelValue])
      return { args, selected }
    },
    template:
      '<div style="max-width: 320px; min-height: 420px"><MultiSelectFilter v-bind="args" v-model="selected" /></div>',
  }),
} satisfies Meta<typeof MultiSelectFilter>
export default meta
type Story = StoryObj<typeof meta>
export const AllTags: Story = {}
export const MultipleSelected: Story = { args: { modelValue: ['gameplay', 'ui'] } }
export const Unavailable: Story = { args: { disabled: true, modelValue: ['gameplay'] } }
export const Empty: Story = { args: { options: [] } }
export const UnknownSelection: Story = { args: { modelValue: ['removed'] } }

export const Inline: Story = { args: { inline: true } }
