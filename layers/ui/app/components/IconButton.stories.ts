import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Icon from './Icon.vue'
import IconButton from './IconButton.vue'

const meta = {
  title: 'UI/IconButton',
  component: IconButton,
  args: { label: 'Actions for this post' },
  render: (args) => ({
    components: { Icon, IconButton },
    setup: () => ({ args }),
    template: '<IconButton v-bind="args"><Icon name="ellipsis" /></IconButton>',
  }),
} satisfies Meta<typeof IconButton>
export default meta

type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Bordered: Story = { args: { variant: 'default' } }
export const Disabled: Story = { args: { disabled: true } }
export const Busy: Story = { args: { busy: true } }
