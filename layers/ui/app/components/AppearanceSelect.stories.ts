import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import AppearanceSelect from './AppearanceSelect.vue'

const meta = {
  title: 'UI/AppearanceSelect',
  component: AppearanceSelect,
  args: { modelValue: 'system' },
  render: (args) => ({
    components: { AppearanceSelect },
    setup() {
      const preference = ref(args.modelValue)
      return { preference }
    },
    template: '<AppearanceSelect v-model="preference" />',
  }),
} satisfies Meta<typeof AppearanceSelect>
export default meta
type Story = StoryObj<typeof meta>
export const System: Story = {}
