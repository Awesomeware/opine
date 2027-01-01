import { storyInput } from '../../../../../.storybook/test-input'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import PostMetadataPreview from './PostMetadataPreview.vue'
import type { FeedbackPostSummary } from '../../../shared/posts/contracts'

const base: FeedbackPostSummary = {
  id: 'metadata-example',
  publicId: 'metadata1234',
  title: 'Named Mob Spawns and Placeholder Farming Feel Anti-Casual',
  excerpt:
    'Long waits for named spawns make it difficult to make progress during a short evening session.',
  classification: {
    gameId: 'eqlegends',
    topicId: 'encounters',
    intent: 'adjust',
    details: { zone: 'Everfrost Peaks', names: ['Karg IceBear'] },
  },
  createdAt: '2026-12-25T12:00:00.000Z',
  author: { name: 'Sage Finch' },
  opinionCount: 0,
  discussionCount: 0,
  agreeCount: 0,
  disagreeCount: 0,
  lockedAt: null,
  latestResponsePublicId: null,
}
const posts: FeedbackPostSummary[] = [
  base,
  {
    ...base,
    id: 'druid',
    publicId: 'druid1234567',
    title:
      'Druid Spell: Share Form of the Great Wolf and Druid Spell: Form of the Great Wolf Upgrades',
    excerpt:
      'Increasing the rank does not seem to improve the wolf-form benefit. Could the upgrades be checked?',
    classification: {
      gameId: 'eqlegends',
      topicId: 'abilities',
      intent: 'broken',
      details: {
        names: ['Share Form of the Great Wolf', 'Form of the Great Wolf'],
        classes: 'Druid',
      },
    },
    author: { name: 'Quinn Finch' },
  },
  {
    ...base,
    id: 'item',
    publicId: 'item12345678',
    title: 'Review the Berserker epic weapon',
    excerpt: 'The epic weapon feels weaker than expected for the effort involved.',
    classification: {
      gameId: 'eqlegends',
      topicId: 'items',
      intent: 'adjust',
      details: { names: ['Kerasian Axe of Ire'], classes: 'Berserker' },
    },
  },
]
const meta = {
  title: 'Feedback/PostRow/Metadata explorations',
  component: PostMetadataPreview,
  args: { post: base, variant: 'inline' },
  argTypes: {
    variant: {
      control: 'radio',
      options: ['inline', 'chips', 'columns', 'borderless', 'tags-first'],
    },
    post: { control: false },
  },
  parameters: { layout: 'padded' },
  render: (args) => ({
    components: { PostMetadataPreview },
    setup: () => ({
      args,
      posts: storyInput({ posts }).posts.map((post) => ({ ...base, ...post })),
    }),
    template:
      '<div style="max-width: 1060px"><PostMetadataPreview v-for="post in posts" :key="post.id" :post="post" :variant="args.variant" /></div>',
  }),
} satisfies Meta<typeof PostMetadataPreview>
export default meta
type Story = StoryObj<typeof meta>

export const LabelledLine: Story = { args: { variant: 'inline' } }
export const FieldChips: Story = { args: { variant: 'chips' } }
export const BorderlessFieldChips: Story = { args: { variant: 'borderless' } }
export const RoundedTagsFirst: Story = { args: { variant: 'tags-first' } }
export const DetailColumns: Story = { args: { variant: 'columns' } }
export const Narrow: Story = {
  decorators: [() => ({ template: '<div style="max-width: 340px"><story /></div>' })],
}
export const EdgeCases: Story = {
  render: (args) => ({
    components: { PostMetadataPreview },
    setup: () => ({
      args,
      posts: [
        {
          ...posts[1]!,
          id: 'class-only',
          title: 'Class-only feedback',
          classification: {
            gameId: 'eqlegends',
            topicId: 'abilities',
            intent: 'adjust',
            details: { classes: 'Druid' },
          },
        },
        {
          ...base,
          id: 'empty',
          title: 'Feedback without optional fields',
          classification: {
            gameId: 'eqlegends',
            topicId: 'general',
            intent: 'question',
            details: {},
          },
        },
        {
          ...posts[1]!,
          id: 'long',
          title: 'Several long ability names',
          classification: {
            gameId: 'eqlegends',
            topicId: 'abilities',
            intent: 'adjust',
            details: {
              classes: 'Druid / Shaman / Enchanter',
              names: [
                'Share Form of the Great Wolf',
                'Form of the Great Wolf',
                'A deliberately long demonstration ability name',
                'Another long demonstration ability name',
                'One final demonstration ability name',
              ],
            },
          },
        },
      ],
    }),
    template:
      '<div style="max-width: 720px"><PostMetadataPreview v-for="post in posts" :key="post.id" :post="post" :variant="args.variant" /></div>',
  }),
}
