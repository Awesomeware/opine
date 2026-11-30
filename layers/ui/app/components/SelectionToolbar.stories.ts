import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Button from './Button.vue'
import SelectionToolbar from './SelectionToolbar.vue'

const meta = {
  title: 'UI/SelectionToolbar',
  component: SelectionToolbar,
  args: { count: 3, disabled: false },
  render: (args) => ({
    components: { Button, SelectionToolbar },
    setup() {
      const count = ref(args.count)
      const result = ref('')

      function applyAction(action: string) {
        result.value = `${count.value} items ${action}.`
      }

      function clearSelection() {
        count.value = 0
        result.value = 'Selection cleared.'
      }

      return { args, count, result, applyAction, clearSelection }
    },
    template: `
      <SelectionToolbar :count="count" :disabled="args.disabled" @clear="clearSelection">
        <template #actions>
          <Button :disabled="args.disabled || count === 0" @click="applyAction('flagged')">Flag</Button>
          <Button :disabled="args.disabled || count === 0" @click="applyAction('resolved')">Resolve</Button>
          <Button :disabled="args.disabled || count === 0" @click="applyAction('cleared')">Clear state</Button>
        </template>
      </SelectionToolbar>
      <p role="status">{{ result }}</p>
    `,
  }),
} satisfies Meta<typeof SelectionToolbar>
export default meta

type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const Narrow: Story = {
  decorators: [() => ({ template: '<div style="max-width: 320px"><story /></div>' })],
}
