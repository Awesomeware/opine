import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { computed, ref } from 'vue'
import { analyticsPeriods } from '../../../shared/analytics/periods'
import FeedbackDashboard from './FeedbackDashboard.vue'
import type {
  AnalyticsFilters,
  FeedbackAnalytics,
  SubjectType,
} from '../../../shared/analytics/contracts'
import type { FeedbackPostSummary } from '../../../shared/posts/contracts'

const scenarios: {
  title: string
  excerpt: string
  intent: FeedbackPostSummary['classification']['intent']
  type: SubjectType
  name: string
  topic: string
}[] = [
  {
    title: 'Druid HoT fails after casting on a pet',
    excerpt: 'Casting the same heal on a player immediately after healing a pet does nothing.',
    intent: 'broken',
    type: 'class',
    name: 'Druid',
    topic: 'Classes, builds, spells and abilities',
  },
  {
    title: 'Thrash goes on cooldown while stunned',
    excerpt: 'The ability never fires, but I have to wait for its full cooldown.',
    intent: 'broken',
    type: 'ability',
    name: 'Thrash',
    topic: 'Classes, builds, spells and abilities',
  },
  {
    title: 'Remove the melee damage cap at level 30 and below',
    excerpt: 'Melee damage should scale alongside ranged auto attacks.',
    intent: 'adjust',
    type: 'class',
    name: 'Warrior',
    topic: 'Classes, builds, spells and abilities',
  },
  {
    title: 'The PoH dungeon crawl takes too long',
    excerpt: 'Our group had to leave before reaching the final encounter.',
    intent: 'experience',
    type: 'zone',
    name: 'PoH',
    topic: 'Zones and encounters',
  },
  {
    title: 'Checkmate feels impossibly rare in Nek Castle',
    excerpt: 'After weeks of runs, nobody in our group has seen the item drop.',
    intent: 'adjust',
    type: 'item',
    name: 'Checkmate',
    topic: 'Items and equipment',
  },
  {
    title: 'Harm Touch is too weak below level 40',
    excerpt: 'The damage feels too low to justify the cooldown.',
    intent: 'adjust',
    type: 'ability',
    name: 'Harm Touch',
    topic: 'Classes, builds, spells and abilities',
  },
  {
    title: 'Rampage cooldown stops reducing at 60 seconds',
    excerpt: 'Additional cooldown reduction no longer changes the timer.',
    intent: 'broken',
    type: 'ability',
    name: 'Rampage',
    topic: 'Classes, builds, spells and abilities',
  },
  {
    title: 'Make Druid healing indicators easier to read',
    excerpt: 'A clearer party indicator would help track active healing effects.',
    intent: 'suggest',
    type: 'class',
    name: 'Druid',
    topic: 'Interface and controls',
  },
]
const records = Array.from({ length: 48 }, (_, index) => {
  const scenario = scenarios[index % scenarios.length]!
  const createdAt = new Date(Date.UTC(2026, 9, 25) + index * 14 * 60 * 60 * 1000).toISOString()
  const post: FeedbackPostSummary = {
    opinionCount: index,
    discussionCount: index * 2,
    agreeCount: index * 3,
    disagreeCount: 0,
    id: `post-${index}`,
    publicId: `example${index}`,
    title: scenario.title,
    excerpt: scenario.excerpt,
    createdAt,
    author: { name: 'Thalen' },
    lockedAt: null,
    latestResponsePublicId: null,
    tags: [
      {
        id: scenario.topic,
        name: scenario.topic,
        icon: null,
        isActive: true,
        description: '',
        group: 'character',
        templateKey: 'none',
        templateVersion: 1,
        version: 1,
      },
    ],
    classification: {
      primaryTopicId: scenario.topic,
      relatedTopicIds: [],
      intent: scenario.intent,
      templateKey: 'none',
      templateVersion: 1,
      details: {},
    },
  }
  return { post, type: scenario.type, name: scenario.name, key: scenario.name.toLowerCase() }
})
function fixture(filters: AnalyticsFilters): FeedbackAnalytics {
  const {
    range: { start, end },
    buckets,
  } = analyticsPeriods(filters.days, filters.period, new Date('2026-11-22T12:00:00Z'))
  const scoped = records.filter(
    (record) => record.post.createdAt >= start && record.post.createdAt < end,
  )
  const subjects: FeedbackAnalytics['subjects'] = []
  for (const record of scoped) {
    let subject = subjects.find(
      (subject) => subject.type === record.type && subject.key === record.key,
    )
    if (!subject) {
      subject = { type: record.type, key: record.key, name: record.name, posts: 0, bugs: 0 }
      subjects.push(subject)
    }
    subject.posts++
    if (record.post.classification.intent === 'broken') {
      subject.bugs++
    }
  }
  for (const bucket of buckets) {
    bucket.count = scoped.filter(
      (record) =>
        record.post.createdAt >= bucket.start &&
        record.post.createdAt < bucket.end &&
        record.post.classification.intent === 'broken',
    ).length
  }
  const selected = buckets.find((bucket) => bucket.start === filters.bucket)
  const matches = scoped
    .filter(
      (record) =>
        (!filters.intent || record.post.classification.intent === filters.intent) &&
        (!filters.subject ||
          (record.key === filters.subject && record.type === filters.subjectType)) &&
        (!filters.q ||
          `${record.post.title} ${record.post.excerpt} ${record.name}`
            .toLowerCase()
            .includes(filters.q.toLowerCase())) &&
        (!selected ||
          (record.post.createdAt >= selected.start && record.post.createdAt < selected.end)),
    )
    .map((record) => record.post)
    .reverse()
  const page = Math.min(filters.page, Math.max(1, Math.ceil(matches.length / 10)))
  return {
    range: { start, end },
    totals: {
      posts: scoped.length,
      bugs: scoped.filter((record) => record.post.classification.intent === 'broken').length,
      named: scoped.length,
    },
    subjects: subjects.sort((a, b) => b.posts - a.posts || a.name.localeCompare(b.name)),
    buckets,
    results: {
      posts: matches.slice((page - 1) * 10, page * 10),
      total: matches.length,
      page,
      pageSize: 10,
    },
  }
}
const defaults: AnalyticsFilters = { days: 30, period: 'week', page: 1 }
const meta = {
  title: 'Feedback/Dashboard',
  component: FeedbackDashboard,
  parameters: { layout: 'fullscreen' },
  args: { filters: defaults, data: fixture(defaults), loading: false, error: '' },
  decorators: [
    () => ({ template: '<div style="max-width:1156px;margin:auto;padding:24px"><story /></div>' }),
  ],
} satisfies Meta<typeof FeedbackDashboard>
export default meta
export const Default: StoryObj<typeof meta> = {
  render: (args) => ({
    components: { FeedbackDashboard },
    setup() {
      const filters = ref({ ...defaults })
      const data = computed(() => fixture(filters.value))
      return { args, filters, data }
    },
    template:
      '<FeedbackDashboard v-bind="args" :filters="filters" :data="data" @change="filters = $event" />',
  }),
}
export const Empty: StoryObj<typeof meta> = {
  args: {
    data: {
      ...fixture(defaults),
      totals: { posts: 0, bugs: 0, named: 0 },
      subjects: [],
      buckets: fixture(defaults).buckets.map((bucket) => ({ ...bucket, count: 0 })),
      results: { posts: [], total: 0, page: 1, pageSize: 10 },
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
      const filters = ref({ ...defaults })
      const loading = ref(false)
      const data = computed(() => (loading.value ? null : fixture(filters.value)))
      async function change(value: AnalyticsFilters) {
        loading.value = true
        filters.value = value
        await new Promise((resolve) => setTimeout(resolve, 150))
        loading.value = false
      }
      return { args, filters, data, loading, change }
    },
    template:
      '<FeedbackDashboard v-bind="args" :filters="filters" :data="data" :loading="loading" @change="change" />',
  }),
}
