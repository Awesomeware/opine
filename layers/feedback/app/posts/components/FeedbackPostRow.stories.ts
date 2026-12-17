import type { Meta, StoryObj } from '@storybook/vue3-vite'
import FeedbackPostRow from './FeedbackPostRow.vue'
import FeedbackReviewLabel from '../../review/components/FeedbackReviewLabel.vue'

const meta = {
  title: 'Feedback/PostRow',
  component: FeedbackPostRow,
  args: {
    post: {
      opinionCount: 12,
      discussionCount: 7,
      agreeCount: 24,
      disagreeCount: 3,
      id: 'example-grouping',
      publicId: 'grouping1234',
      classification: {
        primaryTopicId: 'gameplay',
        relatedTopicIds: ['ui'],
        intent: 'experience',
        templateKey: 'none',
        templateVersion: 1,
        details: {},
      },
      tags: [
        {
          id: 'gameplay',
          name: 'Gameplay',
          icon: '🕹️',
          isActive: true,
          version: 1,
          description: '',
          group: 'experience',
          templateKey: 'none',
          templateVersion: 1,
        },
        {
          id: 'ui',
          name: 'UI',
          icon: '💻',
          isActive: true,
          version: 1,
          description: '',
          group: 'experience',
          templateKey: 'none',
          templateVersion: 1,
        },
      ],
      title: 'Finding a group takes most of my evening',
      excerpt: 'Forty minutes organising a group, barely an hour left to play.',
      lockedAt: null,
      latestResponsePublicId: 'response1234',
      createdAt: '2026-11-20T12:00:00.000Z',
      author: { name: 'Thalen' },
    },
  },
} satisfies Meta<typeof FeedbackPostRow>
export default meta
export const Default: StoryObj<typeof meta> = {}

export const WithoutResponse: StoryObj<typeof meta> = {
  args: { post: { ...meta.args.post, latestResponsePublicId: null } },
}

export const LongContent: StoryObj<typeof meta> = {
  args: {
    post: {
      ...meta.args.post,
      title:
        'A long proposal about making group invitations easier to notice during busy encounters',
      excerpt:
        'The invitation can disappear behind other windows while I am fighting. A clearer reminder would help groups get together without repeated messages.',
      latestResponsePublicId: 'response1234',
    },
  },
}

export const Locked: StoryObj<typeof meta> = {
  args: { post: { ...meta.args.post, lockedAt: '2026-11-20T13:00:00.000Z' } },
}

export const WithoutTags: StoryObj<typeof meta> = {
  args: { post: { ...meta.args.post, tags: [] } },
}

export const Narrow: StoryObj<typeof meta> = {
  args: {
    post: {
      ...meta.args.post,
      ...LongContent.args?.post,
      latestResponsePublicId: null,
      lockedAt: '2026-11-20T13:00:00.000Z',
    },
  },
  decorators: [() => ({ template: '<div style="max-width: 320px"><story /></div>' })],
}

export const ManagerReview: StoryObj<typeof meta> = {
  args: { post: { ...meta.args.post, lockedAt: '2026-11-20T13:00:00.000Z' } },
  render: (args) => ({
    components: { FeedbackPostRow, FeedbackReviewLabel },
    setup: () => ({ args }),
    template: `<FeedbackPostRow v-bind="args"><template #review><FeedbackReviewLabel :review="{ label: 'needs_action', commentsSinceResponse: 1 }" /></template></FeedbackPostRow>`,
  }),
}
