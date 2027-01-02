<script setup lang="ts">
import { computed, ref } from 'vue'
import { getTopic } from '../../../shared/games'
import Button from '../../../../ui/app/components/Button.vue'
import Notice from '../../../../ui/app/components/Notice.vue'
import MetricSummary from '../../../../ui/app/components/MetricSummary.vue'
import PeriodBarChart from '../../../../ui/app/components/PeriodBarChart.vue'
import type {
  AnalyticsFilters,
  FeedbackAnalytics,
  SubjectType,
} from '../../../shared/analytics/contracts'
import { subjectGroups, subjectLabel } from '../../../shared/analytics/subject-config'

const props = defineProps<{
  data: FeedbackAnalytics | null
  filters: AnalyticsFilters
  loading: boolean
  error: string
}>()
const emit = defineEmits<{ change: [filters: AnalyticsFilters]; retry: [] }>()
const tab = ref<SubjectType | 'all'>('all')
const tabs = [
  { key: 'all', label: 'All' },
  ...subjectGroups.map((group) => ({ key: group.id, label: group.label })),
]
const subjects = computed(
  () =>
    props.data?.subjects.filter((subject) => tab.value === 'all' || subject.type === tab.value) ??
    [],
)
const feedbackChart = computed(() => props.filters.chart === 'feedback')
const chartLabel = computed(() => (feedbackChart.value ? 'Feedback posts' : 'Bug reports'))
const bars = computed(
  () =>
    props.data?.buckets.map((bucket) => ({
      key: bucket.start,
      label: `${bucket.label}${bucket.partial ? ' (partial)' : ''}`,
      value: bucket.count,
      description: `${bucket.label}: ${bucket.count} ${chartLabel.value.toLowerCase()}, ${date(bucket.start)} – ${date(new Date(new Date(bucket.end).getTime() - 86400000).toISOString())} UTC`,
    })) ?? [],
)

function date(value: string) {
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
function change(patch: Partial<AnalyticsFilters>) {
  emit('change', {
    days: 30,
    page: 1,
    period: props.filters.period,
    chart: props.filters.chart,
    ...patch,
  })
}
</script>

<template>
  <div class="dashboard">
    <div class="heading">
      <div class="eyebrow">Community insights</div>
      <h1>Statistics</h1>
      <p>Understand what players are talking about.</p>
    </div>
    <Notice v-if="error" role="alert">
      {{ error }}
      <span v-if="data">Showing previously loaded figures; they may be out of date.</span>
      <Button @click="emit('retry')">Retry</Button>
    </Notice>
    <p v-if="loading" role="status">{{ data ? 'Updating statistics…' : 'Loading statistics…' }}</p>
    <div v-if="data" class="metrics">
      <MetricSummary
        label="Feedback posts"
        :value="data.totals.posts"
        note="Submitted in the last 30 days"
      />
      <MetricSummary
        label="Bug reports"
        :value="data.totals.bugs"
        note="Submitted in the last 30 days"
      />
    </div>
    <div v-else-if="loading" class="skeleton" aria-hidden="true">
      <div />
      <div />
    </div>
    <section class="trend panel" aria-labelledby="trend-heading">
      <div class="section-top">
        <div>
          <h2 id="trend-heading">{{ chartLabel }} over time</h2>
          <p>By submission date.</p>
        </div>
        <div class="chart-controls">
          <div class="toggle chart-content" role="group" aria-label="Chart content">
            <Button :aria-pressed="!feedbackChart" @click="change({ chart: 'bugs' })">
              Bug Reports
            </Button>
            <Button :aria-pressed="feedbackChart" @click="change({ chart: 'feedback' })">
              All feedback
            </Button>
          </div>
          <div class="toggle" role="group" aria-label="Chart period">
            <Button :aria-pressed="filters.period === 'week'" @click="change({ period: 'week' })">
              Weekly
            </Button>
            <Button :aria-pressed="filters.period === 'month'" @click="change({ period: 'month' })">
              Monthly
            </Button>
          </div>
        </div>
      </div>
      <PeriodBarChart
        v-if="data"
        :label="`${chartLabel} by period`"
        :bars="bars"
        :interactive="false"
      />
      <div v-else-if="loading" class="trend-skeleton" aria-hidden="true" />
      <p class="chart-note">
        Last 30 days, ending now.
        {{
          filters.period === 'month'
            ? 'Months follow the UTC calendar.'
            : 'Weeks start Monday, in UTC.'
        }}
        Partial bars cover only this window. Counts reflect the current version of each post.
      </p>
    </section>
    <div class="breakdowns">
      <section aria-labelledby="topics-heading">
        <h2 id="topics-heading">Feedback by topic</h2>
        <p class="section-sub">Each post belongs to one topic.</p>
        <table>
          <thead>
            <tr>
              <th scope="col">Topic</th>
              <th scope="col">Posts</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="topic in data?.topics ?? []" :key="topic.topicId">
              <th scope="row">{{ getTopic(topic.topicId)?.name ?? topic.topicId }}</th>
              <td>{{ topic.posts }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="data && !data.topics.length" class="empty">No feedback in this period.</p>
      </section>
      <section aria-labelledby="subjects-heading">
        <h2 id="subjects-heading">Frequently named subjects</h2>
        <p class="section-sub">Distinct posts naming each subject in their details.</p>
        <div class="tabs" role="group" aria-label="Subject type">
          <Button
            v-for="item in tabs"
            :key="item.key"
            variant="tab"
            :aria-pressed="tab === item.key"
            @click="tab = item.key"
          >
            {{ item.label }}
          </Button>
        </div>
        <table>
          <thead>
            <tr>
              <th scope="col">Subject</th>
              <th scope="col">Posts</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="subject in subjects" :key="`${subject.type}:${subject.key}`">
              <th scope="row">
                {{ subject.name }}
                <span class="subject-type">{{ subjectLabel(subject.type) }}</span>
              </th>
              <td>{{ subject.posts }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="data && !subjects.length" class="empty">No named subjects in this period.</p>
        <details class="subject-help">
          <summary>How are these counted?</summary>
          <p>
            Names come from the configured topic detail fields. Slash (/), hyphen (-), comma and
            semicolon separate names. Whitespace alone never splits a name; case and extra spaces
            are ignored. Each post counts once per subject; aliases are not merged. A post may name
            several subjects, so these rows do not add up to the total.
          </p>
          <p>
            Use Community feedback to search titles, feedback and other details. Search matches and
            named-subject counts are different measures.
          </p>
        </details>
      </section>
    </div>
  </div>
</template>

<style scoped>
.dashboard {
  min-width: 0;
}
h1,
h2,
p {
  margin: 0;
}
h1 {
  font-size: 32px;
}
h2 {
  font: 600 20px/1.3 var(--font-body);
}
.heading {
  margin-bottom: 25px;
}
.heading p {
  color: var(--color-text-muted);
  margin-top: 8px;
}
.eyebrow {
  font-size: 12px;
  color: var(--color-accent);
  text-transform: uppercase;
  letter-spacing: 1.6px;
  margin-bottom: 7px;
}
.metrics {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  margin: 20px 0 26px;
  border-block: 1px solid var(--color-border);
  padding: 18px 0;
  gap: 24px;
}
.metrics > * {
  border-right: 1px solid var(--color-border);
  padding-right: 24px;
}
.metrics > :last-child {
  border: 0;
}
.panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
}
.trend {
  padding: 22px 24px 16px;
}
.section-top {
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: 16px;
}
.section-top p,
.section-sub {
  font-size: 14px;
  color: var(--color-text-muted);
  margin-top: 3px;
}
.chart-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.toggle {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.toggle button[aria-pressed='true'] {
  background: var(--color-accent);
  color: var(--color-on-action);
}
.chart-content button[aria-pressed='true'] {
  background: var(--color-action-start);
  color: var(--color-on-action);
}
.chart-note,
.subject-help {
  font-size: 12px;
  color: var(--color-text-muted);
  margin-top: 10px;
}
.breakdowns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 28px;
  margin-top: 30px;
  align-items: start;
}
.breakdowns > section {
  min-width: 0;
}
.tabs {
  display: flex;
  gap: 19px;
  border-bottom: 1px solid var(--color-border);
  margin-top: 16px;
  flex-wrap: wrap;
}
table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
th,
td {
  padding: 11px 10px;
  text-align: left;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--color-border);
}
thead th {
  font-size: 12px;
  font-weight: normal;
  color: var(--color-text-muted);
}
th:last-child,
td {
  width: 64px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
td {
  color: var(--color-accent);
}
.subject-type {
  display: block;
  text-transform: capitalize;
  font-size: 12px;
  font-weight: normal;
  color: var(--color-text-muted);
}
.subject-help summary {
  cursor: pointer;
  padding: 4px 0;
}
.subject-help p {
  margin-top: 7px;
}
.empty {
  padding: 24px 0;
  color: var(--color-text-muted);
}
.trend-skeleton {
  height: 170px;
}
.skeleton {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 24px;
  margin: 24px 0;
}
.skeleton div {
  height: 100px;
  background: var(--color-surface);
  border-radius: var(--radius-panel);
}
@media (max-width: 800px) {
  .breakdowns {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 540px) {
  .metrics,
  .skeleton {
    grid-template-columns: 1fr;
    gap: 16px;
  }
  .metrics > * {
    border: 0;
    padding: 0;
  }
  .section-top {
    flex-direction: column;
  }
  .trend {
    padding: 16px 12px;
  }
  .tabs {
    gap: 12px;
  }
}
</style>
