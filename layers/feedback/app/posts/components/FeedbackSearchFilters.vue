<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import Button from '../../../../ui/app/components/Button.vue'
import { topics } from '../../../shared/games'
import { feedbackIntents } from '../../../shared/posts/classification'
import MultiSelectFilter from '../../../../ui/app/components/MultiSelectFilter.vue'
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
const selectedTopics = ref<string[]>([])
const selectedIntents = ref<string[]>([])
const dateRange = ref('all')
const from = ref('')
const to = ref('')
const error = ref('')
const errorElement = ref<HTMLElement | null>(null)
const today = new Date().toISOString().slice(0, 10)
const earliestDefault = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10)
const custom = computed(() => dateRange.value === 'custom')

function resetDrafts(filters: typeof props.filters) {
  query.value = filters.q
  selectedTopics.value = [...filters.topics]
  selectedIntents.value = [...filters.intents]
  dateRange.value = filters.from || filters.to ? 'custom' : (filters.days ?? 'all')
  from.value = filters.from ?? earliestDefault
  to.value = filters.to ?? today
  error.value = ''
}
watch(() => props.filters, resetDrafts, { immediate: true })

function clear() {
  resetDrafts({ q: '', topics: [], intents: [] })
  emit('clear')
}

async function apply() {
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
    await nextTick()
    errorElement.value?.focus()
    return
  }
  error.value = ''
  emit('change', {
    q: query.value.trim(),
    topics: [...selectedTopics.value],
    intents: [...selectedIntents.value],
    ...dates,
  })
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
    <div v-if="error" id="feedback-filter-error" ref="errorElement" role="alert" tabindex="-1">
      {{ error }}
    </div>
    <div class="filter-grid">
      <label class="search-label" for="feedback-search">
        Search feedback
        <input
          id="feedback-search"
          v-model="query"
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
          aria-labelledby="feedback-range-label"
          aria-describedby="feedback-date-help"
        >
          <option value="all">All time</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="custom">Custom range</option>
        </select>
      </label>
      <MultiSelectFilter
        v-model="selectedTopics"
        label="Topics"
        empty-label="All topics"
        clear-label="Clear topics"
        help="Matches any selected topic"
        :options="topics.map((topic) => ({ value: topic.id, label: topic.name }))"
      />
      <MultiSelectFilter
        v-model="selectedIntents"
        label="Feedback type"
        empty-label="All feedback types"
        clear-label="Clear feedback types"
        help="Matches any selected feedback type"
        :options="feedbackIntents.map(({ value, label }) => ({ value, label }))"
      />
      <div v-if="custom" class="custom-dates">
        <label>
          From
          <input
            v-model="from"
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
        <Button type="submit" variant="primary">Apply filters</Button>
        <Button variant="quiet" @click="clear">Clear filters</Button>
      </div>
    </div>
    <p id="feedback-search-help">
      Search titles, feedback and public details. Results show newest feedback first.
    </p>
    <p id="feedback-date-help">
      Dates use UTC. Custom ranges include both dates, up to 366 days, ending no later than today.
    </p>
  </form>
</template>

<style scoped>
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
