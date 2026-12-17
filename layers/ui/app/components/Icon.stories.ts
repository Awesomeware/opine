import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Icon from './Icon.vue'
import Button from './Button.vue'
const meta = { title: 'UI/Icon', component: Icon, args: { name: 'context' } } satisfies Meta<
  typeof Icon
>
export default meta
export const Default: StoryObj<typeof meta> = {}

export const Ellipsis: StoryObj<typeof meta> = { args: { name: 'ellipsis' } }

export const Illustrated: StoryObj<typeof meta> = {
  args: { name: 'suggestion', illustrated: true },
  render: () => ({
    components: { Icon },
    template: `<div style="display: flex; gap: 20px; font-size: 24px">
      <Icon name="suggestion" illustrated />
      <Icon name="book" illustrated />
      <Icon name="context" illustrated />
      <Icon name="discussion" illustrated />
      <Icon name="different-view" illustrated />
    </div>`,
  }),
}

export const PrimaryAction: StoryObj<typeof meta> = {
  args: { name: 'suggestion' },
  render: (args) => ({
    components: { Icon, Button },
    setup: () => ({ args }),
    template: '<Button variant="primary"><Icon v-bind="args" />Share an idea</Button>',
  }),
}
