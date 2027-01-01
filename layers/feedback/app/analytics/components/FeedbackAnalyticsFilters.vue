<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import Button from '../../../../ui/app/components/Button.vue'
import { topics } from '../../../shared/games'
import { feedbackIntents } from '../../../shared/posts/classification'
import type { AnalyticsFilters } from '../../../shared/analytics/contracts'
import { validateAnalyticsInput } from '../../../shared/analytics/input'

const props = defineProps<{ filters: AnalyticsFilters }>()
const emit = defineEmits<{ change: [filters: AnalyticsFilters]; clear: [] }>()
const query = ref('')
const topicId = ref('')
const intent = ref('')
const dateRange = ref('30')
const from = ref('')
const to = ref('')
const error = ref('')
const errorElement = ref<HTMLElement | null>(null)
const clearButton = ref<InstanceType<typeof Button> | null>(null)
const today = new Date().toISOString().slice(0, 10)
const earliestDefault = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10)
const custom = computed(() => dateRange.value === 'custom')

function resetDrafts(filters: AnalyticsFilters) {
  query.value = filters.q ?? ''
  topicId.value = filters.topicId ?? ''
  intent.value = filters.intent ?? ''
  dateRange.value = filters.from ? 'custom' : String(filters.days)
  from.value = filters.from ?? earliestDefault
  to.value = filters.to ?? today
  error.value = ''
}
watch(() => props.filters, resetDrafts, { immediate: true })

function clear() {
  resetDrafts({ days: 30, period: props.filters.period, chart: props.filters.chart, page: 1 })
  emit('clear')
}

async function apply() {
  const next = {
    ...props.filters,
    q: query.value.trim() || undefined,
    topicId: topicId.value || undefined,
    intent: intent.value || undefined,
    days: custom.value ? 30 : Number(dateRange.value),
    from: custom.value ? from.value : undefined,
    to: custom.value ? to.value : undefined,
    bucket: undefined,
    page: 1,
  }
  const parsed = validateAnalyticsInput(
    Object.fromEntries(
      Object.entries(next)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => [key, String(value)]),
    ),
  )
  if (!parsed.success) {
    error.value = parsed.fieldErrors.filters ?? 'Check your filters.'
    await nextTick()
    errorElement.value?.focus()
    return
  }
  error.value = ''
  emit('change', parsed.data)
}

defineExpose({ focusClear: () => clearButton.value?.focus() })
</script>

<template>
  <form class="filters" aria-label="Statistics filters" novalidate @submit.prevent="apply">
    <div v-if="error" id="statistics-filter-error" ref="errorElement" role="alert" tabindex="-1">
      {{ error }}
    </div>
    <div class="filter-grid">
      <label class="search-label" for="dashboard-search">
        Search feedback
        <input
          id="dashboard-search"
          v-model="query"
          type="search"
          placeholder="Search titles, feedback and details…"
          maxlength="200"
          aria-describedby="dashboard-search-help"
        />
      </label>
      <label>
        <span id="statistics-range-label">Date range</span>
        <select
          v-model="dateRange"
          aria-labelledby="statistics-range-label"
          aria-describedby="statistics-date-help"
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="custom">Custom range</option>
        </select>
      </label>
      <label>
        <span id="statistics-topic-label">Topic</span>
        <select v-model="topicId" aria-labelledby="statistics-topic-label">
          <option value="">All topics</option>
          <option v-for="topic in topics" :key="topic.id" :value="topic.id">
            {{ topic.name }}
          </option>
        </select>
      </label>
      <label>
        <span id="statistics-type-label">Feedback type</span>
        <select v-model="intent" aria-labelledby="statistics-type-label">
          <option value="">All feedback types</option>
          <option v-for="item in feedbackIntents" :key="item.value" :value="item.value">
            {{ item.label }}
          </option>
        </select>
      </label>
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
              error ? 'statistics-date-help statistics-filter-error' : 'statistics-date-help'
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
              error ? 'statistics-date-help statistics-filter-error' : 'statistics-date-help'
            "
          />
        </label>
      </div>
      <div class="filter-actions">
        <Button type="submit" variant="primary">Apply filters</Button>
        <Button ref="clearButton" variant="quiet" @click="clear">Clear filters</Button>
      </div>
    </div>
    <p id="dashboard-search-help">
      Search and filters apply to all counts, breakdowns and feedback below.
    </p>
    <p id="statistics-date-help">
      Dates use UTC. Custom ranges include both dates, up to 366 days, ending no later than today.
    </p>
    <slot />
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
