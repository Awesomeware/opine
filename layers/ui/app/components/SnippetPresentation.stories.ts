import { storyInput } from '../../../../.storybook/test-input'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import SnippetPresentation from './SnippetPresentation.vue'

const meta = {
  title: 'UI/SnippetPresentation',
  component: SnippetPresentation,
  render: (args) => ({
    components: { SnippetPresentation },
    setup: () => ({ args: storyInput(args) }),
    template: '<SnippetPresentation v-bind="args" />',
  }),
  args: {
    text: 'Original post: https://example.com/feedback\r\n\r\n \t\r\nCopied with attribution.\n\nThe feedback starts here.\nMore detail is available in the full post.',
  },
} satisfies Meta<typeof SnippetPresentation>
export default meta

type Story = StoryObj<typeof meta>
export const Multiline: Story = {}
export const LongLink: Story = {
  args: { text: `Original post: https://example.com/${'feedback'.repeat(40)}\nMore context.` },
}
