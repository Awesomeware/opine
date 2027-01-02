import { storyInput } from '../../../../../.storybook/test-input'
import { selectedGame, topics } from '../../../shared/games'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { computed, ref } from 'vue'
import FeedbackDashboard from './FeedbackDashboard.vue'
import type { AnalyticsFilters, FeedbackAnalytics } from '../../../shared/analytics/contracts'

// Component examples supply a fixed server result. Filtering and aggregation are
// exercised against the real API; this harness only records component events.
const data: FeedbackAnalytics = {
  range: { start: '2026-11-01T00:00:00Z', end: '2026-12-01T00:00:00Z' },
  totals: { posts: 2, bugs: 1, named: 2 },
  topics: [{ topicId: topics[0]!.id, posts: 2 }],
  subjects: [
    { type: 'class', key: 'class alpha', name: 'Class Alpha', posts: 1, bugs: 1 },
    { type: 'ability', key: 'ability beta', name: 'Ability Beta', posts: 1, bugs: 0 },
  ],
  buckets: [
    {
      start: '2026-11-01T00:00:00Z',
      end: '2026-11-08T00:00:00Z',
      label: 'Nov 1',
      partial: false,
      count: 1,
    },
    {
      start: '2026-11-08T00:00:00Z',
      end: '2026-11-15T00:00:00Z',
      label: 'Nov 8',
      partial: false,
      count: 0,
    },
  ],
  results: {
    total: 2,
    page: 1,
    pageSize: 1,
    posts: [
      {
        id: 'example-post',
        publicId: 'examplePost1',
        title: 'A representative feedback result',
        excerpt: 'A concrete observation about a recent experience.',
        classification: {
          gameId: selectedGame.id,
          topicId: topics[0]!.id,
          intent: 'broken',
          details: {},
        },
        createdAt: '2026-11-02T12:00:00Z',
        author: { name: 'Example author' },
        opinionCount: 0,
        discussionCount: 0,
        agreeCount: 0,
        disagreeCount: 0,
        lockedAt: null,
        latestResponsePublicId: null,
      },
    ],
  },
}
const defaults: AnalyticsFilters = { days: 30, period: 'month', chart: 'feedback', page: 1 }
const meta = {
  title: 'Feedback/Dashboard',
  component: FeedbackDashboard,
  parameters: { layout: 'fullscreen' },
  args: { filters: defaults, data, loading: false, error: '' },
  decorators: [
    () => ({ template: '<div style="max-width:1156px;margin:auto;padding:24px"><story /></div>' }),
  ],
} satisfies Meta<typeof FeedbackDashboard>
export default meta

export const Default: StoryObj<typeof meta> = {
  render: (args) => ({
    components: { FeedbackDashboard },
    setup() {
      const input = storyInput(args)
      const data = {
        ...args.data!,
        ...input.data,
        results: { ...args.data!.results, ...input.data?.results },
      }
      const filters = ref({ ...input.filters })
      const response = computed(() => ({
        ...data,
        results: { ...data.results, page: filters.value.page },
      }))
      return { args, filters, response }
    },
    template:
      '<FeedbackDashboard v-bind="args" :filters="filters" :data="response" @change="filters = $event" /><output data-testid="filters" style="display:block;overflow-wrap:anywhere">{{ JSON.stringify(filters) }}</output>',
  }),
}
export const Empty: StoryObj<typeof meta> = {
  args: {
    data: {
      ...data,
      totals: { posts: 0, bugs: 0, named: 0 },
      subjects: [],
      topics: [],
      buckets: data.buckets.map((bucket) => ({ ...bucket, count: 0 })),
      results: { posts: [], total: 0, page: 1, pageSize: 1 },
    },
  },
}
export const Loading: StoryObj<typeof meta> = { args: { data: null, loading: true } }
export const Error: StoryObj<typeof meta> = {
  args: { data: null, error: 'Could not load dashboard. Try again.' },
}
export const Stale: StoryObj<typeof meta> = {
  args: { error: 'Could not refresh dashboard. Try again.' },
}
export const LoadingInteraction: StoryObj<typeof meta> = {
  render: (args) => ({
    components: { FeedbackDashboard },
    setup() {
      const input = storyInput(args)
      const data = {
        ...args.data!,
        ...input.data,
        results: { ...args.data!.results, ...input.data?.results },
      }
      const filters = ref({ ...input.filters })
      const loading = ref(false)
      const response = computed(() =>
        loading.value ? null : { ...data, results: { ...data.results, page: filters.value.page } },
      )
      async function change(value: AnalyticsFilters) {
        loading.value = true
        filters.value = value
        await new Promise((resolve) => setTimeout(resolve, 150))
        loading.value = false
      }
      return { args, filters, response, loading, change }
    },
    template:
      '<FeedbackDashboard v-bind="args" :filters="filters" :data="response" :loading="loading" @change="change" /><output data-testid="filters" style="display:block;overflow-wrap:anywhere">{{ JSON.stringify(filters) }}</output>',
  }),
}
