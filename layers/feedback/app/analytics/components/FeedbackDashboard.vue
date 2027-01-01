<script setup lang="ts">
import { getTopic } from '../../../shared/games'
import FeedbackAnalyticsFilters from './FeedbackAnalyticsFilters.vue'
import { computed, nextTick, ref, watch } from 'vue'
import SnippetPresentation from '../../../../ui/app/components/SnippetPresentation.vue'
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
import { feedbackIntents } from '../../../shared/posts/classification'

const props = defineProps<{
  data: FeedbackAnalytics | null
  filters: AnalyticsFilters
  loading: boolean
  error: string
}>()
const emit = defineEmits<{ change: [filters: AnalyticsFilters]; retry: [] }>()
const dashboardElement = ref<HTMLElement | null>(null)
const tab = ref<SubjectType | 'all'>('all')
const filterForm = ref<InstanceType<typeof FeedbackAnalyticsFilters> | null>(null)
const resultsHeading = ref<HTMLElement | null>(null)
const tabs = [
  { key: 'all', label: 'All' },
  ...subjectGroups.map((group) => ({ key: group.id, label: group.label })),
]
const subjects = computed(
  () =>
    props.data?.subjects.filter((subject) => tab.value === 'all' || subject.type === tab.value) ??
    [],
)
const selectedSubject = computed(() =>
  props.data?.subjects.find(
    (subject) =>
      subject.type === props.filters.subjectType && subject.key === props.filters.subject,
  ),
)
const selectedBucket = computed(() =>
  props.data?.buckets.find((bucket) => bucket.start === props.filters.bucket),
)
const feedbackChart = computed(() => props.filters.chart === 'feedback')
const chartLabel = computed(() => (feedbackChart.value ? 'Feedback posts' : 'Bug reports'))
const bars = computed(
  () =>
    props.data?.buckets.map((bucket) => ({
      key: bucket.start,
      label: `${bucket.label}${bucket.partial ? ' (partial)' : ''}`,
      value: bucket.count,
      description: `${bucket.label}: ${bucket.count} ${chartLabel.value.toLowerCase()}, ${range(bucket.start, bucket.end)} UTC`,
    })) ?? [],
)
const pages = computed(() =>
  props.data ? Math.max(1, Math.ceil(props.data.results.total / props.data.results.pageSize)) : 1,
)
let pendingFocus: { key: string; chart: boolean; element: HTMLElement } | null = null
function rememberFocus() {
  const element = document.activeElement
  if (!(element instanceof HTMLElement)) {
    return
  }
  const key = element.dataset.analyticsFocus ?? element.dataset.chartKey
  pendingFocus = key ? { key, chart: element.dataset.chartKey !== undefined, element } : null
}
watch(
  () => props.data,
  async (value) => {
    if (!value || !pendingFocus) {
      return
    }
    const target = pendingFocus
    pendingFocus = null
    await nextTick()
    if (document.activeElement !== document.body && document.activeElement !== target.element) {
      return
    }
    const attribute = target.chart ? 'data-chart-key' : 'data-analytics-focus'
    const element = Array.from(
      dashboardElement.value?.querySelectorAll<HTMLElement>(`[${attribute}]`) ?? [],
    ).find((element) => element.getAttribute(attribute) === target.key)
    if (element instanceof HTMLButtonElement && element.disabled) {
      resultsHeading.value?.focus()
    } else {
      if (element) {
        element.focus()
      } else {
        resultsHeading.value?.focus()
      }
    }
  },
)
function date(value: string) {
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
function range(start: string, end: string) {
  return `${date(start)} – ${date(new Date(new Date(end).getTime() - 86400000).toISOString())}`
}
function change(patch: Partial<AnalyticsFilters>) {
  rememberFocus()
  emit('change', { ...props.filters, page: 1, ...patch })
}
function clear() {
  rememberFocus()
  emit('change', { days: 30, period: props.filters.period, chart: props.filters.chart, page: 1 })
}
function applyFilters(filters: AnalyticsFilters) {
  rememberFocus()
  emit('change', filters)
}
function selectSubject(type: SubjectType, key: string) {
  change({ subjectType: type, subject: key, bucket: undefined })
}
function selectBucket(bucket?: string) {
  change({ bucket })
}
function selectPeriod(event: Event) {
  selectBucket((event.target as HTMLSelectElement).value || undefined)
}
async function remove(patch: Partial<AnalyticsFilters>) {
  change(patch)
  await nextTick()
  filterForm.value?.focusClear()
}
function intentLabel(value: string) {
  return feedbackIntents.find((intent) => intent.value === value)?.label ?? value
}
</script>
<template>
  <div ref="dashboardElement" class="dashboard">
    <div class="heading">
      <div>
        <div class="eyebrow">Community insights</div>
        <h1>Statistics</h1>
        <p>
          Understand what players are talking about, and follow the feedback behind the numbers.
        </p>
      </div>
    </div>
    <FeedbackAnalyticsFilters
      ref="filterForm"
      :filters="filters"
      @change="applyFilters"
      @clear="clear"
    >
      <div class="chips">
        <button
          v-if="filters.subject"
          type="button"
          class="chip"
          :aria-label="`Remove ${subjectLabel(filters.subjectType)}: ${selectedSubject?.name ?? filters.subject}`"
          @click="remove({ subject: undefined, subjectType: undefined, bucket: undefined })"
        >
          {{ subjectLabel(filters.subjectType) }}: {{ selectedSubject?.name ?? filters.subject }} ×
        </button>
        <button
          v-if="filters.q"
          type="button"
          class="chip"
          :aria-label="`Remove search: ${filters.q}`"
          @click="remove({ q: undefined, bucket: undefined })"
        >
          Search: {{ filters.q }} ×
        </button>
        <button
          v-if="filters.topicId"
          type="button"
          class="chip"
          :aria-label="`Remove topic: ${getTopic(filters.topicId)?.name ?? filters.topicId}`"
          @click="remove({ topicId: undefined, bucket: undefined })"
        >
          Topic: {{ getTopic(filters.topicId)?.name ?? filters.topicId }} ×
        </button>
      </div>
    </FeedbackAnalyticsFilters>
    <Notice v-if="error" role="alert">
      {{ error }}
      <span v-if="data">Showing previously loaded figures; they may be out of date.</span>
      <Button @click="emit('retry')">Retry</Button>
    </Notice>
    <p v-if="loading" role="status">{{ data ? 'Updating statistics…' : 'Loading statistics…' }}</p>
    <div v-if="!data && loading" class="skeleton" aria-hidden="true">
      <div />
      <div />
    </div>
    <div v-if="!data && loading" class="trend-skeleton panel" aria-hidden="true" />
    <template v-if="data">
      <div class="metrics">
        <MetricSummary
          label="Feedback posts"
          :value="data.totals.posts"
          note="Matching current filters"
        />
        <MetricSummary
          label="Bug reports"
          :value="data.totals.bugs"
          note="Matching current filters"
        />
      </div>
      <section class="trend panel" aria-labelledby="trend-heading">
        <div class="section-top">
          <div>
            <h2 id="trend-heading">{{ chartLabel }} over time</h2>
            <p>
              By submission date. Select a bar or use Results period below to explore those posts.
            </p>
          </div>
          <div class="chart-controls">
            <div class="toggle chart-content" role="group" aria-label="Chart content">
              <Button
                data-analytics-focus="chart:bugs"
                :aria-pressed="!feedbackChart"
                @click="change({ chart: 'bugs', bucket: undefined })"
              >
                Bug Reports
              </Button>
              <Button
                data-analytics-focus="chart:feedback"
                :aria-pressed="feedbackChart"
                @click="change({ chart: 'feedback', bucket: undefined })"
              >
                All feedback
              </Button>
            </div>
            <div class="toggle" role="group" aria-label="Chart period">
              <Button
                data-analytics-focus="period:week"
                :aria-pressed="filters.period === 'week'"
                @click="change({ period: 'week', bucket: undefined })"
              >
                Weekly
              </Button>
              <Button
                data-analytics-focus="period:month"
                :aria-pressed="filters.period === 'month'"
                @click="change({ period: 'month', bucket: undefined })"
              >
                Monthly
              </Button>
            </div>
          </div>
        </div>
        <PeriodBarChart
          :label="`${chartLabel} by period`"
          :bars="bars"
          :selected="filters.bucket"
          @select="selectBucket"
        />
        <p class="chart-note">
          <template v-if="filters.from && filters.to">
            {{ date(filters.from) }} – {{ date(filters.to) }} UTC.
          </template>
          <template v-else>Last {{ filters.days }} days, ending now.</template>
          {{
            feedbackChart
              ? 'All feedback matching the filters.'
              : 'Bug reports matching the filters.'
          }}
          {{
            filters.period === 'month'
              ? 'Months cover only the dates within the selected range; edge months may be partial.'
              : 'Weeks start Monday, in UTC.'
          }}
          Partial bars cover only the selected window. Counts reflect the current version of each
          post.
        </p>
      </section>
    </template>
    <div class="workspace">
      <div class="breakdowns">
        <section aria-labelledby="topics-heading">
          <h2 id="topics-heading">Feedback by topic</h2>
          <p class="section-sub">
            Each post belongs to one topic. Select a topic to filter the dashboard.
          </p>
          <div class="subject-head" aria-hidden="true">
            <span>Topic</span>
            <span>Posts</span>
          </div>
          <button
            v-for="topic in data?.topics ?? []"
            :key="topic.topicId"
            type="button"
            class="subject-row"
            :data-analytics-focus="`topic:${topic.topicId}`"
            :aria-label="`${getTopic(topic.topicId)?.name ?? topic.topicId}, ${topic.posts} posts`"
            :aria-pressed="filters.topicId === topic.topicId"
            @click="change({ topicId: topic.topicId, bucket: undefined })"
          >
            <strong>{{ getTopic(topic.topicId)?.name ?? topic.topicId }}</strong>
            <span class="num">{{ topic.posts }}</span>
          </button>
          <p v-if="data && !data.topics.length" class="empty">No topics match these filters.</p>
        </section>
        <section aria-labelledby="subjects-heading">
          <h2 id="subjects-heading">Frequently named subjects</h2>
          <p class="section-sub">Distinct matching posts naming each subject in their details.</p>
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
          <div class="subject-head" aria-hidden="true">
            <span>Subject</span>
            <span>Posts</span>
          </div>
          <button
            v-for="subject in subjects"
            :key="`${subject.type}:${subject.key}`"
            type="button"
            class="subject-row"
            :data-analytics-focus="`subject:${subject.type}:${subject.key}`"
            :aria-label="`${subject.name}, ${subjectLabel(subject.type)}, ${subject.posts} posts`"
            :aria-pressed="filters.subjectType === subject.type && filters.subject === subject.key"
            @click="selectSubject(subject.type, subject.key)"
          >
            <span>
              <strong>{{ subject.name }}</strong>
              <span class="subject-type">{{ subjectLabel(subject.type) }}</span>
            </span>
            <span class="num">{{ subject.posts }}</span>
          </button>
          <p v-if="data && !subjects.length" class="empty">No named subjects in this period.</p>
          <details class="subject-help">
            <summary>How are these counted?</summary>
            <p>
              Names come from the configured topic detail fields. Slash (/), hyphen (-), comma and
              semicolon separate names. Whitespace alone never splits a name; case and extra spaces
              are ignored. Each post counts once per subject; aliases are not merged. A post may
              name several subjects, so these rows do not add up to the total.
            </p>
            <p>
              Search feedback to also find mentions in titles, feedback and other details. Search
              matches and named-subject counts are different measures.
            </p>
          </details>
        </section>
      </div>
      <section aria-labelledby="explorer-heading">
        <div class="section-heading">
          <h2 id="explorer-heading" ref="resultsHeading" tabindex="-1">Explore feedback</h2>
        </div>
        <p class="section-sub">Feedback matching the filters above.</p>
        <div class="result-toolbar">
          <span role="status">
            {{
              data
                ? `${data.results.total} matching posts`
                : loading
                  ? 'Finding posts…'
                  : 'Results unavailable'
            }}
          </span>
          <label>
            <span id="statistics-results-period-label">Results period</span>
            <select
              aria-labelledby="statistics-results-period-label"
              :value="filters.bucket ?? ''"
              data-analytics-focus="results:period"
              :disabled="!data"
              @change="selectPeriod"
            >
              <option value="">Entire selected date range</option>
              <option
                v-for="bucket in data?.buckets ?? []"
                :key="bucket.start"
                :value="bucket.start"
              >
                {{ chartLabel }} · {{ range(bucket.start, bucket.end) }} ({{ bucket.count }})
              </option>
            </select>
          </label>
        </div>
        <div v-if="filters.bucket" class="chips">
          <button
            type="button"
            class="chip"
            aria-label="Remove selected period"
            @click="remove({ bucket: undefined })"
          >
            {{ chartLabel }} ·
            {{ selectedBucket ? range(selectedBucket.start, selectedBucket.end) : filters.bucket }}
            ×
          </button>
        </div>
        <div v-if="data" class="results">
          <p v-if="!data.results.posts.length" class="empty">
            No feedback matches these filters. Try another subject or a broader search.
          </p>
          <article v-for="post in data.results.posts" :key="post.id" class="post-row">
            <slot name="post-link" :post="post">
              <a class="post-title" :href="`/feedback/${post.publicId}`">{{ post.title }}</a>
            </slot>
            <SnippetPresentation class="excerpt" :text="post.excerpt" />
            <div class="post-meta">
              <span>{{ intentLabel(post.classification.intent) }}</span>
              <span v-if="getTopic(post.classification.topicId)">
                {{ getTopic(post.classification.topicId)?.name }}
              </span>
              <time :datetime="post.createdAt">{{ date(post.createdAt) }}</time>
            </div>
            <p v-if="filters.subject || filters.q" class="match">
              {{
                filters.subject
                  ? `Named ${subjectLabel(filters.subjectType)}: ${selectedSubject?.name ?? filters.subject}`
                  : `Text match: ${filters.q}`
              }}
            </p>
          </article>
          <div class="pagination">
            <Button
              data-analytics-focus="pagination:previous"
              :disabled="data.results.page <= 1"
              @click="change({ page: data.results.page - 1 })"
            >
              Previous
            </Button>
            <span>Page {{ data.results.page }} of {{ pages }}</span>
            <Button
              data-analytics-focus="pagination:next"
              :disabled="data.results.page >= pages"
              @click="change({ page: data.results.page + 1 })"
            >
              Next
            </Button>
          </div>
        </div>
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
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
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
.section-top,
.section-heading {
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
.workspace {
  display: grid;
  grid-template-columns: 0.88fr 1.12fr;
  gap: 28px;
  margin-top: 30px;
  align-items: start;
}
.workspace > section,
.breakdowns {
  min-width: 0;
}
.breakdowns {
  display: grid;
  gap: 28px;
}
.tabs {
  display: flex;
  gap: 19px;
  border-bottom: 1px solid var(--color-border);
  margin-top: 16px;
  flex-wrap: wrap;
}
.subject-head,
.subject-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 44px;
  gap: 12px;
  align-items: center;
}
.subject-head {
  font-size: 12px;
  color: var(--color-text-muted);
  padding: 13px 10px 8px;
}
.subject-head span:not(:first-child),
.num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.subject-row {
  padding: 11px 10px;
  width: 100%;
  color: var(--color-text);
  border: 0;
  border-bottom: 1px solid var(--color-border);
  background: transparent;
  text-align: left;
  font: inherit;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.subject-row:hover {
  background: var(--color-control-hover);
}
.subject-row[aria-pressed='true'] {
  background: var(--color-selected-background);
  box-shadow: inset 3px 0 var(--color-accent);
}
.subject-type {
  display: block;
  text-transform: capitalize;
  font-size: 12px;
  color: var(--color-text-muted);
}
.subject-row .num {
  color: var(--color-accent);
}
.subject-help summary {
  cursor: pointer;
  padding: 4px 0;
}
.subject-help p {
  margin-top: 7px;
}
.result-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  justify-content: space-between;
  border-top: 1px solid var(--color-border);
  padding-top: 12px;
  font-size: 14px;
}
.result-toolbar label {
  min-width: 0;
  font-size: 12px;
}
.result-toolbar select {
  display: block;
  max-width: 300px;
  width: 100%;
  font-size: 14px;
  padding: 5px 8px;
}
.chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.chip {
  padding: 3px 9px;
  border: 1px solid var(--color-accent);
  background: var(--color-selected-background);
  color: var(--color-accent);
  border-radius: 3px;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.post-row {
  padding: 16px 0;
  border-bottom: 1px solid var(--color-border);
  overflow-wrap: anywhere;
}
.post-title,
:slotted(.post-title) {
  display: block;
  font-weight: 600;
  font-size: 17px;
  line-height: 1.35;
  color: var(--color-text);
  text-decoration: none;
}
.post-title:hover,
:slotted(.post-title:hover) {
  color: var(--color-accent);
}
.excerpt {
  margin-top: 6px;
  color: var(--color-text-muted);
  font-size: 14px;
}
.post-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  font-size: 12px;
  color: var(--color-text-muted);
  margin-top: 9px;
}
.match {
  font-size: 12px;
  color: var(--color-accent);
  margin-top: 6px;
}
.pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 18px;
  font-size: 13px;
}
.empty {
  padding: 24px 0;
  color: var(--color-text-muted);
}
.trend-skeleton {
  height: 286px;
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
  .heading {
    align-items: start;
    flex-direction: column;
  }
  .workspace {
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
  .result-toolbar {
    align-items: start;
    flex-direction: column;
  }
  .section-heading {
    align-items: center;
  }
  .tabs {
    gap: 12px;
  }
}
</style>
