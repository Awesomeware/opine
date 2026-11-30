import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import Checkbox from './Checkbox.vue'

const meta = {
  title: 'UI/Checkbox',
  component: Checkbox,
  args: { label: 'Select all shown', modelValue: false },
  render: (args) => ({
    components: { Checkbox },
    setup() {
      const checked = ref(args.modelValue)
      return { args, checked }
    },
    template: '<Checkbox v-bind="args" v-model="checked" />',
  }),
} satisfies Meta<typeof Checkbox>
export default meta

type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Checked: Story = { args: { modelValue: true } }
export const Indeterminate: Story = {
  args: { indeterminate: true },
  render: (args) => ({
    components: { Checkbox },
    setup() {
      const checked = ref(false)
      const indeterminate = ref(true)
      function updateChecked(value: boolean) {
        checked.value = value
        indeterminate.value = false
      }
      return { args, checked, indeterminate, updateChecked }
    },
    template: `
      <Checkbox v-bind="args" :model-value="checked" :indeterminate="indeterminate"
        @update:model-value="updateChecked" />
    `,
  }),
}
export const HiddenLabel: Story = {
  args: { label: 'Select: Preview gear effects before upgrading', hideLabel: true },
}
export const Disabled: Story = { args: { disabled: true } }
export const DisabledChecked: Story = { args: { disabled: true, modelValue: true } }
