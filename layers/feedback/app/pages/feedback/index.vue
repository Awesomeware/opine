<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import { nextTick, onMounted, onBeforeUnmount } from 'vue'
import FeedbackDiscoveryFilters from '../../posts/components/FeedbackDiscoveryFilters.vue'
import { filterValues } from '../../utils/filter-values'
import FilterToolbar from '../../../../ui/app/components/FilterToolbar.vue'
import FeedbackPostRow from '../../posts/components/FeedbackPostRow.vue'
import { useRequestScope } from '../../composables/useRequestScope'
import type { FeedbackPage, FeedbackPostSummary } from '../../../shared/posts/contracts'

useHead({ title: 'Community feedback · Opine' })

const filtersExpanded = ref(false)
const heading = ref<HTMLElement | null>(null)
const filterPanel = ref<HTMLElement | null>(null)
const headingHeight = ref(0)
const filterHeight = ref(0)
let layoutObserver: ResizeObserver | undefined

onMounted(() => {
  // Measure wrapped headings and expanded filters rather than assuming a fixed height.
  layoutObserver = new ResizeObserver(() => {
    headingHeight.value = heading.value?.getBoundingClientRect().height ?? 0
    filterHeight.value = filterPanel.value?.getBoundingClientRect().height ?? 0
  })
  if (heading.value) layoutObserver.observe(heading.value)
  if (filterPanel.value) layoutObserver.observe(filterPanel.value)
})
onBeforeUnmount(() => layoutObserver?.disconnect())
const route = useRoute()
const query = computed(() => ({
  q: typeof route.query.q === 'string' ? route.query.q : '',
  topics: filterValues(route.query.topics),
  intents: filterValues(route.query.intents),
  limit: 20,
}))

// Draft filter controls become active only when applied to the URL.
const filters = reactive({
  q: query.value.q,
  topics: [...query.value.topics],
  intents: [...query.value.intents],
})

watch(query, (value) =>
  Object.assign(filters, value, { topics: [...value.topics], intents: [...value.intents] }),
)

const apiQuery = computed(() => ({
  ...query.value,
  topics: query.value.topics.join(',') || undefined,
  intents: query.value.intents.join(',') || undefined,
}))
const { data, pending, error, refresh } = useFetch<FeedbackPage>('/api/feedback/posts', {
  query: apiQuery,
})

const pagination = useRequestScope()
const extraPosts = ref<FeedbackPostSummary[]>([])
const nextCursor = ref<string | null>(null)
const loadingMore = ref(false)
const items = ref<HTMLOListElement | null>(null)
const moreError = ref('')

watch(
  data,
  (value) => {
    pagination.startRequest()
    loadingMore.value = false
    moreError.value = ''
    extraPosts.value = []
    nextCursor.value = value?.nextCursor ?? null
  },
  { immediate: true },
)

watch(query, () => {
  pagination.startRequest()
  loadingMore.value = false
  moreError.value = ''
})

const posts = computed(() => [...(data.value?.posts ?? []), ...extraPosts.value])

async function applyFilters() {
  await navigateTo({
    path: '/feedback',
    query: {
      ...(filters.q.trim() ? { q: filters.q.trim() } : {}),
      ...(filters.topics.length ? { topics: filters.topics.join(',') } : {}),
      ...(filters.intents.length ? { intents: filters.intents.join(',') } : {}),
    },
  })
}

async function loadMore() {
  if (!nextCursor.value || loadingMore.value) {
    return
  }

  const previousCount = posts.value.length
  const focusedElement = document.activeElement
  const isCurrent = pagination.startRequest()
  loadingMore.value = true
  moreError.value = ''

  try {
    const page = await $fetch<FeedbackPage>('/api/feedback/posts', {
      query: { ...apiQuery.value, cursor: nextCursor.value },
    })
    if (!isCurrent()) {
      return
    }

    extraPosts.value.push(...page.posts)
    nextCursor.value = page.nextCursor
    await nextTick()
    if (document.activeElement === focusedElement || document.activeElement === document.body) {
      const firstNewItem = items.value?.children.item(previousCount)
      if (firstNewItem instanceof HTMLElement) {
        firstNewItem.focus()
      }
    }
  } catch {
    if (isCurrent()) {
      moreError.value = 'Unable to load more feedback. Please try again.'
    }
  } finally {
    if (isCurrent()) {
      loadingMore.value = false
    }
  }
}
</script>

<template>
  <main
    id="main-content"
    tabindex="-1"
    class="content-column"
    :style="{
      '--feed-heading-height': `${headingHeight}px`,
      '--feed-filter-height': `${filterHeight}px`,
    }"
  >
    <div ref="heading" class="page-heading">
      <div>
        <h1>Community feedback</h1>
      </div>
      <NuxtLink class="ui-button ui-button-primary" to="/feedback/new">Share feedback</NuxtLink>
    </div>
    <div class="feed-layout">
      <aside ref="filterPanel" class="feed-filters" aria-label="Feedback filters">
        <Button
          class="filter-toggle"
          :aria-expanded="filtersExpanded"
          aria-controls="feed-filter-panel"
          @click="filtersExpanded = !filtersExpanded"
        >
          Filters{{
            filters.topics.length + filters.intents.length
              ? ` (${filters.topics.length + filters.intents.length})`
              : ''
          }}
        </Button>
        <div id="feed-filter-panel" :class="{ 'filters-collapsed': !filtersExpanded }">
          <FilterToolbar
            class="filters"
            sidebar
            role="search"
            aria-label="Filter feedback"
            @submit="applyFilters"
          >
            <FeedbackDiscoveryFilters
              v-model:search="filters.q"
              v-model:topics="filters.topics"
              v-model:intents="filters.intents"
              inline
            />
            <template #actions>
              <Button type="submit" variant="primary">Apply filters</Button>
            </template>
          </FilterToolbar>
        </div>
      </aside>
      <section class="feed-results" aria-label="Feedback results" tabindex="0">
        <p class="list-caption">Newest feedback first</p>
        <p v-if="pending" role="status">Loading feedback…</p>
        <Notice v-else-if="error" as="div" role="alert">
          <p>Unable to load feedback. Please try again.</p>
          <Button type="button" @click="refresh()">Retry</Button>
        </Notice>
        <template v-else>
          <div v-if="!posts.length" class="panel empty-state">
            <h2>No feedback found</h2>
            <p>Try another search or share your own feedback.</p>
            <NuxtLink to="/feedback/new">Share feedback</NuxtLink>
          </div>
          <ol v-else ref="items" class="feedback-list">
            <li v-for="post in posts" :key="post.id" tabindex="-1">
              <FeedbackPostRow :post="post">
                <template #title>
                  <NuxtLink :to="`/feedback/${post.publicId}`">{{ post.title }}</NuxtLink>
                </template>
              </FeedbackPostRow>
            </li>
          </ol>
          <Notice v-if="moreError" role="alert">{{ moreError }}</Notice>
          <div v-if="nextCursor" class="load-more">
            <Button type="button" :busy="loadingMore" @click="loadMore">
              {{ loadingMore ? 'Loading…' : 'Load more feedback' }}
            </Button>
          </div>
        </template>
      </section>
    </div>
  </main>
</template>

<style scoped>
.content-column {
  max-width: 1440px;
  padding-top: 34px;
}
.page-heading {
  position: sticky;
  top: 0;
  z-index: 3;
  padding-block: 12px;
  background: var(--color-background);
  margin-bottom: 12px;
  gap: 16px;
}
h1 {
  margin: 0;
  font-size: clamp(1.7rem, 3vw, 2.15rem);
}
.feed-layout {
  display: flex;
  flex-direction: column;
  gap: 28px;
}
.feed-filters {
  position: sticky;
  top: calc(var(--feed-heading-height) + 12px);
  z-index: 2;
  max-height: min(50dvh, calc(100dvh - var(--feed-heading-height) - 24px));
  overflow-y: auto;
  background: var(--color-background);
  border-radius: var(--radius-panel);
}
.feed-results {
  --feed-scroll-offset: 8px;

  max-height: calc(100dvh - var(--feed-heading-height) - var(--feed-filter-height) - 52px);
  overflow-y: auto;
  overscroll-behavior-y: contain;
}
.feedback-list > li,
.feed-results :deep(a),
.load-more {
  scroll-margin-top: var(--feed-scroll-offset);
}
.feed-filters,
.feed-results {
  min-width: 0;
}
.filter-toggle {
  display: none;
}
@media (min-width: 1100px) {
  .feed-layout {
    display: grid;
    grid-template-columns: 280px minmax(0, 1fr);
    gap: 36px;
    align-items: start;
  }
  .feed-filters {
    max-height: calc(100dvh - var(--feed-heading-height) - 24px);
  }
  .feed-results {
    --feed-scroll-offset: calc(var(--feed-heading-height) + 24px);

    max-height: none;
    overflow: visible;
    overscroll-behavior-y: auto;
  }
}
@media (max-width: 650px) {
  .filter-toggle {
    display: inline-flex;
  }
  #feed-filter-panel {
    margin-top: 12px;
  }
  .filters-collapsed {
    display: none;
  }
}
.list-caption {
  color: var(--color-text-muted);
  font-size: 0.75rem;
  margin: 0 0 8px;
}
.feedback-list {
  list-style: none;
  padding: 0;
  margin: 0;
  border-top: 1px solid var(--color-border);
}
.empty-state {
  padding: 36px;
  text-align: center;
}
.load-more {
  text-align: center;
  margin: 28px 0;
}
@media (max-width: 650px) {
  .page-heading {
    display: flex;
    flex-wrap: wrap;
  }
  .page-heading .ui-button {
    margin: 0;
  }
}
</style>
