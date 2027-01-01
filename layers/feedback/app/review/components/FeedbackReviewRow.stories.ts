import { storyInput } from '../../../../../.storybook/test-input'
import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import type { ReviewLabel } from '../../../shared/review/private-contracts'
import ListPanel from '../../../../ui/app/components/ListPanel.vue'
import FeedbackReviewRow from './FeedbackReviewRow.vue'

const meta = {
  title: 'Feedback/ReviewRow',
  component: FeedbackReviewRow,
  render: (args) => ({
    components: { FeedbackReviewRow },
    setup: () => ({ args: { ...args, post: { ...args.post, ...storyInput({ post: {} }).post } } }),
    template: '<FeedbackReviewRow v-bind="args" />',
  }),
  args: {
    selected: false,
    disabled: false,
    post: {
      opinionCount: 12,
      discussionCount: 7,
      agreeCount: 24,
      disagreeCount: 3,
      id: 'example-grouping',
      publicId: 'grouping1234',
      title: 'Make group invitations easier to notice',
      excerpt: 'Group invitations are easy to miss while reading chat.',
      classification: {
        gameId: 'eqlegends',
        topicId: 'general',
        intent: 'experience',
        details: {},
      },
      author: { name: 'Thalen' },
      createdAt: '2026-11-20T12:00:00.000Z',
      lockedAt: null,
      latestResponsePublicId: 'response1234',
      label: null,
      commentsSinceResponse: 3,
    },
  },
  decorators: [
    () => ({
      components: { ListPanel },
      template: '<ListPanel title="All feedback"><story /></ListPanel>',
    }),
  ],
} satisfies Meta<typeof FeedbackReviewRow>
export default meta

type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const NeedsAction: Story = { args: { post: { ...meta.args.post, label: 'needs_action' } } }
export const Resolved: Story = {
  args: { post: { ...meta.args.post, label: 'resolved', commentsSinceResponse: 0 } },
}
export const NoResponse: Story = {
  args: { post: { ...meta.args.post, latestResponsePublicId: null, commentsSinceResponse: null } },
}
export const Locked: Story = {
  args: {
    post: { ...meta.args.post, lockedAt: '2026-11-21T12:00:00.000Z', label: 'needs_action' },
  },
}
export const Selected: Story = { args: { selected: true } }
export const Disabled: Story = { args: { disabled: true } }
export const SelectionLimit: Story = { args: { selectionDisabled: true } }
export const Narrow: Story = {
  args: {
    post: {
      ...meta.args.post,
      title: 'Show a clearer reminder when group invitations arrive during a busy encounter',
      label: 'needs_action',
      commentsSinceResponse: 1,
    },
  },
  decorators: [() => ({ template: '<div style="max-width: 320px"><story /></div>' })],
}
export const Interactive: Story = {
  render: (args) => ({
    components: { FeedbackReviewRow },
    setup() {
      const post = ref({ ...args.post })
      const selected = ref(args.selected)
      function change(label: ReviewLabel) {
        post.value.label = label
      }
      return { args, post, selected, change }
    },
    template:
      '<FeedbackReviewRow v-bind="args" :post="post" :selected="selected" @select="selected = $event" @change="change" />',
  }),
}
