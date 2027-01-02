<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import Button from '../../../../ui/app/components/Button.vue'
import Badge from '../../../../ui/app/components/Badge.vue'
import { getTopic, topics } from '../../../shared/games'
import { feedbackIntents } from '../../../shared/posts/classification'
import { parseFeedbackDates } from '../../../shared/posts/date-filter'

const props = defineProps<{
  filters: {
    q: string
    topics: string[]
    intents: string[]
    days?: string
    from?: string
    to?: string
  }
}>()
const emit = defineEmits<{ change: [filters: typeof props.filters]; clear: [] }>()
const query = ref('')
const topicId = ref('')
const intent = ref('')
const selectedTopics = ref<string[]>([])
const selectedIntents = ref<string[]>([])
let searchTimer: ReturnType<typeof setTimeout> | undefined
let submittedFilters: string | undefined
const dateRange = ref('all')
const from = ref('')
const to = ref('')
const error = ref('')
const clearButton = ref<InstanceType<typeof Button> | null>(null)
const today = new Date().toISOString().slice(0, 10)
const earliestDefault = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10)
const custom = computed(() => dateRange.value === 'custom')

function resetDrafts(filters: typeof props.filters) {
  clearTimeout(searchTimer)
  query.value = filters.q
  topicId.value = ''
  intent.value = ''
  selectedTopics.value = [...filters.topics]
  selectedIntents.value = [...filters.intents]
  dateRange.value = filters.from || filters.to ? 'custom' : (filters.days ?? 'all')
  from.value = filters.from ?? earliestDefault
  to.value = filters.to ?? today
  error.value = ''
}
watch(
  () => props.filters,
  (filters) => {
    // Our URL update confirms the submission; newer local edits must survive it.
    if (JSON.stringify(filters) !== submittedFilters) {
      resetDrafts(filters)
    }
    submittedFilters = undefined
  },
  { immediate: true },
)

function clear() {
  resetDrafts({ q: '', topics: [], intents: [] })
  emit('clear')
}

function intentLabel(value: string) {
  return feedbackIntents.find((item) => item.value === value)?.label ?? value
}

async function remove(patch: Partial<typeof props.filters>) {
  resetDrafts({
    q: query.value,
    topics: selectedTopics.value,
    intents: selectedIntents.value,
    days: !custom.value && dateRange.value !== 'all' ? dateRange.value : undefined,
    from: custom.value ? from.value : undefined,
    to: custom.value ? to.value : undefined,
    ...patch,
  })
  apply()
  await nextTick()
  clearButton.value?.focus()
}

function scheduleSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(apply, 300)
}
onBeforeUnmount(() => clearTimeout(searchTimer))

function addTopic() {
  if (topicId.value && !selectedTopics.value.includes(topicId.value)) {
    selectedTopics.value.push(topicId.value)
  }
  topicId.value = ''
  apply()
}
function addIntent() {
  if (intent.value && !selectedIntents.value.includes(intent.value)) {
    selectedIntents.value.push(intent.value)
  }
  intent.value = ''
  apply()
}

function apply() {
  clearTimeout(searchTimer)
  const dates = {
    days: !custom.value && dateRange.value !== 'all' ? dateRange.value : undefined,
    from: custom.value ? from.value : undefined,
    to: custom.value ? to.value : undefined,
  }
  try {
    parseFeedbackDates(dates)
    if (query.value.trim().length > 200 || query.value.includes('\0')) {
      throw new Error('Use at most 200 characters without null characters.')
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Check your filters.'
    return
  }
  error.value = ''
  const filters = {
    q: query.value.trim(),
    topics: [...selectedTopics.value],
    intents: [...selectedIntents.value],
    ...dates,
  }
  submittedFilters = JSON.stringify(filters)
  emit('change', filters)
}
</script>

<template>
  <form
    class="filters"
    role="search"
    aria-label="Filter feedback"
    novalidate
    @submit.prevent="apply"
  >
    <div v-if="error" id="feedback-filter-error" role="alert" tabindex="-1">
      {{ error }}
    </div>
    <div class="filter-grid">
      <label class="search-label" for="feedback-search">
        Search feedback
        <input
          id="feedback-search"
          v-model="query"
          @input="scheduleSearch"
          @keydown.enter.prevent="apply"
          type="search"
          placeholder="Search titles, feedback and details…"
          maxlength="200"
          aria-describedby="feedback-search-help"
        />
      </label>
      <label>
        <span id="feedback-range-label">Date range</span>
        <select
          v-model="dateRange"
          @change="apply"
          aria-labelledby="feedback-range-label"
          aria-describedby="feedback-date-help"
        >
          <option value="all">All time</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="custom">Custom range</option>
        </select>
      </label>
      <label>
        <span id="feedback-topic-label">Topic</span>
        <select v-model="topicId" aria-labelledby="feedback-topic-label" @change="addTopic">
          <option value="">{{ selectedTopics.length ? 'Add topic…' : 'All topics' }}</option>
          <option
            v-for="topic in topics.filter((item) => !selectedTopics.includes(item.id))"
            :key="topic.id"
            :value="topic.id"
          >
            {{ topic.name }}
          </option>
        </select>
      </label>
      <label>
        <span id="feedback-type-label">Feedback type</span>
        <select v-model="intent" aria-labelledby="feedback-type-label" @change="addIntent">
          <option value="">
            {{ selectedIntents.length ? 'Add feedback type…' : 'All feedback types' }}
          </option>
          <option
            v-for="item in feedbackIntents.filter((item) => !selectedIntents.includes(item.value))"
            :key="item.value"
            :value="item.value"
          >
            {{ item.label }}
          </option>
        </select>
      </label>
      <div v-if="custom" class="custom-dates">
        <label>
          From
          <input
            v-model="from"
            @change="apply"
            type="date"
            :max="to || today"
            required
            :aria-invalid="!!error"
            :aria-describedby="
              error ? 'feedback-date-help feedback-filter-error' : 'feedback-date-help'
            "
          />
        </label>
        <label>
          To
          <input
            v-model="to"
            @change="apply"
            type="date"
            :min="from"
            :max="today"
            required
            :aria-invalid="!!error"
            :aria-describedby="
              error ? 'feedback-date-help feedback-filter-error' : 'feedback-date-help'
            "
          />
        </label>
      </div>
      <div class="filter-actions">
        <Button ref="clearButton" variant="quiet" @click="clear">Clear filters</Button>
      </div>
    </div>
    <p id="feedback-search-help">
      Search titles, feedback and public details. Results show newest feedback first.
    </p>
    <p id="feedback-date-help">
      Dates use UTC. Custom ranges include both dates, up to 366 days, ending no later than today.
    </p>
    <div class="chips" aria-label="Applied filters">
      <Badge
        as="button"
        shape="pill"
        v-if="filters.q"
        type="button"
        class="chip"
        :aria-label="`Remove search: ${filters.q}`"
        @click="remove({ q: '' })"
      >
        Search: {{ filters.q }} ×
      </Badge>
      <Badge
        as="button"
        shape="pill"
        v-for="topic in filters.topics"
        :key="`topic:${topic}`"
        :icon="getTopic(topic)?.icon"
        type="button"
        class="chip"
        :aria-label="`Remove topic: ${getTopic(topic)?.name ?? topic}`"
        @click="remove({ topics: filters.topics.filter((value) => value !== topic) })"
      >
        {{ getTopic(topic)?.name ?? topic }} ×
      </Badge>
      <Badge
        as="button"
        shape="pill"
        v-for="type in filters.intents"
        :key="`type:${type}`"
        type="button"
        class="chip"
        :aria-label="`Remove feedback type: ${intentLabel(type)}`"
        @click="remove({ intents: filters.intents.filter((value) => value !== type) })"
      >
        {{ intentLabel(type) }} ×
      </Badge>
      <Badge
        as="button"
        shape="pill"
        v-if="filters.days || (filters.from && filters.to)"
        type="button"
        class="chip"
        aria-label="Remove date range"
        @click="remove({ days: undefined, from: undefined, to: undefined })"
      >
        {{ filters.days ? `Last ${filters.days} days` : `${filters.from} – ${filters.to}` }} ×
      </Badge>
    </div>
  </form>
</template>

<style scoped>
.chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.chip {
  white-space: normal;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.filters {
  padding: 18px 20px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
}
.filter-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: end;
  gap: 16px;
}
.search-label {
  grid-column: span 2;
}
label {
  display: block;
  min-width: 0;
  font-size: 13px;
}
input,
select {
  display: block;
  width: 100%;
  min-width: 0;
  margin-top: 5px;
}
.filter-actions,
.custom-dates {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.custom-dates {
  grid-column: 1 / -1;
}
.custom-dates label {
  flex: 1;
}
p {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--color-text-muted);
}
[role='alert'] {
  margin-bottom: 12px;
  color: var(--color-text);
}
@media (max-width: 800px) {
  .filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 540px) {
  .filter-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .search-label {
    grid-column: auto;
  }
  .filters {
    padding: 16px 12px;
  }
  .custom-dates label {
    flex-basis: 100%;
  }
}
</style>
