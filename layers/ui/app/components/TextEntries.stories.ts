import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import TextEntries from './TextEntries.vue'
const meta = {
  title: 'UI/TextEntries',
  component: TextEntries,
  args: { label: 'Names', modelValue: [] },
  render: (args) => ({
    components: { TextEntries },
    setup() {
      const entries = ref([...args.modelValue])
      return { args, entries }
    },
    template: '<TextEntries v-bind="args" v-model="entries" />',
  }),
} satisfies Meta<typeof TextEntries>
export default meta
type Story = StoryObj<typeof meta>
export const Empty: Story = {}
export const Populated: Story = { args: { modelValue: ['First example', 'Second example'] } }
export const AtLimit: Story = { args: { modelValue: ['One', 'Two', 'Three', 'Four', 'Five'] } }
export const Disabled: Story = { args: { modelValue: ['Existing entry'], disabled: true } }
