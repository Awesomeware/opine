<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import { computed, nextTick, ref, watch, type ComponentPublicInstance } from 'vue'
import { moderationActionOptions as actionOptions } from '../utils/moderation-labels'
import {
  parseModerationQuery,
  serializeModerationQuery,
  moderationQueryKey,
  type ModerationView,
} from '../utils/moderation-query'
import FeedbackModerationUserTable from './FeedbackModerationUserTable.vue'
import FeedbackModerationFeedbackTable from './FeedbackModerationFeedbackTable.vue'
import FeedbackModerationEventTable from './FeedbackModerationEventTable.vue'
import Button from '../../../../ui/app/components/Button.vue'
import type {
  ModerationOverview,
  ModerationEventsPage,
  ModerationResult,
} from '../../../shared/review/moderation-contracts'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackWriteError } from '../../api/errors'
import { preservesNativeContext } from '../utils/native-context'
import FeedbackUserModeration from './FeedbackUserModeration.vue'
import FeedbackModerationInspection from './FeedbackModerationInspection.vue'

const tabs = [
  { id: 'users', label: 'Users' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'events', label: 'Event log' },
] as const
const route = useRoute()
const view = computed(() => parseModerationQuery(route.query))
const tab = computed(() => view.value.tab)
const userQuery = ref('')
const feedbackQuery = ref('')
const tabButtons = ref<HTMLButtonElement[]>([])
const userMenus = new Map<string, InstanceType<typeof FeedbackUserModeration>>()
const overview = ref<ModerationOverview | null>(null)
const events = ref<ModerationEventsPage | null>(null)
const error = ref('')
const loading = ref(false)
const scope = useRequestScope()
const confirmed = ref<ModerationResult | null>(null)
let inspectionOpener: HTMLElement | null = null
const inspectionOpen = ref(false)
const selectedInspection = ref<string | undefined>()
const pageSize = 25
// Merge rapid actions before the router commits; applied state still belongs to the URL.
let intended: ModerationView | null = null
let navigation = 0
let previousView: ModerationView | undefined
let retainOnNavigation = false

async function changeView(patch: Partial<ModerationView>, retainUsers = false) {
  const next = parseModerationQuery(
    serializeModerationQuery({ ...(intended ?? view.value), ...patch }),
  )
  const query = serializeModerationQuery(next)
  if (
    moderationQueryKey(query) ===
    moderationQueryKey(serializeModerationQuery(intended ?? view.value))
  )
    return false
  intended = next
  const request = ++navigation
  retainOnNavigation = retainUsers
  scope.startRequest()
  if (!next.showDeleted || next.tab !== view.value.tab) inspectionOpen.value = false
  try {
    await navigateTo({ query })
    return request === navigation && moderationQueryKey(route.query) === moderationQueryKey(query)
  } finally {
    if (request === navigation) intended = null
  }
}
function setUserMenu(id: string, value: Element | ComponentPublicInstance | null) {
  if (value) userMenus.set(id, value as InstanceType<typeof FeedbackUserModeration>)
  else userMenus.delete(id)
}
function openUserMenu(event: MouseEvent, id: string) {
  if (preservesNativeContext(event)) return
  event.preventDefault()
  userMenus.get(id)?.open()
}
function selectTab(value: ModerationView['tab']) {
  return changeView({ tab: value })
}
async function tabKeydown(event: KeyboardEvent, index: number) {
  let next = index
  if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
  else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = tabs.length - 1
  else return
  event.preventDefault()
  if (await selectTab(tabs[next]!.id)) {
    await nextTick()
    tabButtons.value[next]?.focus()
  }
}
async function fetchPanel(retainUsers = false) {
  const current = scope.startRequest()
  const selected = view.value
  if (!retainUsers) overview.value = null
  events.value = null
  error.value = ''
  loading.value = true
  try {
    const common = {
      showDeleted: selected.showDeleted,
      days: selected.days || undefined,
      limit: pageSize,
    }
    if (selected.tab === 'events') {
      const result = await $fetch<ModerationEventsPage>('/api/feedback/moderation/events', {
        query: {
          ...common,
          postId: selected.postId || undefined,
          targetUserId: selected.targetUserId || undefined,
          action: selected.action || undefined,
          cursor: selected.cursor || undefined,
          direction: selected.cursor ? selected.direction : undefined,
        },
      })
      if (current()) events.value = result
    } else {
      const query =
        selected.tab === 'users'
          ? {
              userOffset: selected.userOffset,
              userQuery: selected.userQuery || undefined,
              restriction: selected.restriction === 'all' ? undefined : selected.restriction,
              userSort: selected.userSort,
            }
          : {
              feedbackOffset: selected.feedbackOffset,
              feedbackQuery: selected.feedbackQuery || undefined,
            }
      const result = await $fetch<ModerationOverview>('/api/feedback/moderation/overview', {
        query: { ...common, ...query },
      })
      if (current()) overview.value = result
    }
  } catch (failure) {
    if (current())
      error.value = confirmed.value
        ? 'Action saved, but this view could not refresh. Counts may be out of date. Please retry.'
        : feedbackWriteError(failure)
  } finally {
    if (current()) loading.value = false
  }
}
function load() {
  return fetchPanel()
}
async function applyConfirmed(result: ModerationResult) {
  scope.startRequest()
  confirmed.value = result
  if (overview.value)
    overview.value = {
      ...overview.value,
      users: overview.value.users.map((user) =>
        user.userId === result.target.userId ? { ...user, ...result.target } : user,
      ),
    }
  const currentNavigation = navigation
  const mutationPath = route.fullPath
  await fetchPanel(true)
  await nextTick()
  if (
    navigation === currentNavigation &&
    route.fullPath === mutationPath &&
    document.activeElement === document.body
  )
    tabButtons.value[tabs.findIndex((item) => item.id === tab.value)]?.focus()
}
function changePeriod(event: Event) {
  const days = parseModerationQuery({ days: (event.target as HTMLSelectElement).value }).days
  void changeView({ days, userOffset: 0, feedbackOffset: 0, cursor: '', direction: 'next' })
}
function changeDeleted(event: Event) {
  inspectionOpen.value = false
  void changeView({
    showDeleted: (event.target as HTMLInputElement).checked,
    feedbackOffset: 0,
    cursor: '',
    direction: 'next',
  })
}
function searchUsers() {
  void changeView({ userQuery: userQuery.value.trim(), userOffset: 0 })
}
function changeRestriction(event: Event) {
  const restriction = parseModerationQuery({
    restriction: (event.target as HTMLSelectElement).value,
  }).restriction
  void changeView({ restriction, userOffset: 0 })
}
function sortUsers(userSort: ModerationView['userSort']) {
  void changeView({ userSort, userOffset: 0 }, true)
}
function searchFeedback() {
  void changeView({ feedbackQuery: feedbackQuery.value.trim(), feedbackOffset: 0 })
}
async function drilldown(postId: string, targetUserId: string) {
  if (
    await changeView({
      tab: 'events',
      postId,
      targetUserId,
      action: '',
      cursor: '',
      direction: 'next',
    })
  ) {
    await nextTick()
    tabButtons.value[2]?.focus()
  }
}
function clearDrilldown() {
  void changeView({ postId: '', targetUserId: '', cursor: '', direction: 'next' })
}
function changeAction(event: Event) {
  const action = parseModerationQuery({ action: (event.target as HTMLSelectElement).value }).action
  void changeView({ action, cursor: '', direction: 'next' })
}
async function latestEvents() {
  if (await changeView({ cursor: '', direction: 'next' })) {
    await nextTick()
    tabButtons.value[2]?.focus()
  }
}
function movePage(direction: -1 | 1) {
  const selected = intended ?? view.value
  if (selected.tab === 'users')
    void changeView({
      userOffset:
        direction === 1
          ? (overview.value?.nextUserOffset ?? selected.userOffset)
          : Math.max(0, selected.userOffset - pageSize),
    })
  else if (selected.tab === 'feedback')
    void changeView({
      feedbackOffset:
        direction === 1
          ? (overview.value?.nextFeedbackOffset ?? selected.feedbackOffset)
          : Math.max(0, selected.feedbackOffset - pageSize),
    })
  else {
    const cursor = direction === 1 ? events.value?.nextCursor : events.value?.previousCursor
    if (cursor) void changeView({ cursor, direction: direction === 1 ? 'next' : 'previous' })
  }
}
const pageLabel = computed(() =>
  tab.value === 'events'
    ? events.value?.previousCursor
      ? 'Earlier events'
      : 'Latest events'
    : `Page ${Math.floor((tab.value === 'users' ? view.value.userOffset : view.value.feedbackOffset) / pageSize) + 1}`,
)
const hasPrevious = computed(() =>
  tab.value === 'events'
    ? !!events.value?.previousCursor
    : (tab.value === 'users' ? view.value.userOffset : view.value.feedbackOffset) > 0,
)
const hasNext = computed(() =>
  tab.value === 'users'
    ? overview.value?.nextUserOffset != null
    : tab.value === 'feedback'
      ? overview.value?.nextFeedbackOffset != null
      : !!events.value?.nextCursor,
)
const filteredName = computed(() => {
  const selected = view.value
  const labels: string[] = []
  if (selected.targetUserId)
    labels.push(
      events.value?.items.find((event) => event.target?.id === selected.targetUserId)?.target
        ?.name ?? `Account ${selected.targetUserId}`,
    )
  if (selected.postId)
    labels.push(
      events.value?.items.find((event) => event.post?.id === selected.postId)?.post?.title ??
        `Feedback ${selected.postId}`,
    )
  return labels.join(' · ')
})
function inspect(publicId?: string) {
  inspectionOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  selectedInspection.value = publicId
  inspectionOpen.value = true
}
async function closeInspection() {
  inspectionOpen.value = false
  await nextTick()
  if (inspectionOpener?.isConnected) inspectionOpener.focus()
  else tabButtons.value[1]?.focus()
}
watch(
  () => route.fullPath,
  () => {
    const next = view.value
    const canonical = serializeModerationQuery(next)
    scope.startRequest()
    if (!next.showDeleted || previousView?.tab !== next.tab) inspectionOpen.value = false
    if (moderationQueryKey(route.query) !== moderationQueryKey(canonical)) {
      overview.value = null
      events.value = null
      void navigateTo({ query: canonical }, { replace: true })
      return
    }
    if (previousView?.userQuery !== next.userQuery) userQuery.value = next.userQuery
    if (previousView?.feedbackQuery !== next.feedbackQuery) feedbackQuery.value = next.feedbackQuery
    previousView = next
    const retain =
      retainOnNavigation &&
      next.tab === 'users' &&
      intended !== null &&
      moderationQueryKey(canonical) === moderationQueryKey(serializeModerationQuery(intended))
    retainOnNavigation = false
    void fetchPanel(retain)
  },
  { immediate: true },
)
</script>

<template>
  <div class="workspace">
    <div role="tablist" aria-label="Moderation views" class="tabs">
      <button
        v-for="(item, index) in tabs"
        :id="`moderation-tab-${item.id}`"
        :key="item.id"
        ref="tabButtons"
        type="button"
        role="tab"
        :aria-selected="tab === item.id"
        :aria-controls="`moderation-panel-${item.id}`"
        :tabindex="tab === item.id ? 0 : -1"
        @click="selectTab(item.id)"
        @keydown="tabKeydown($event, index)"
      >
        {{ item.label }}
      </button>
    </div>
    <section
      :id="`moderation-panel-${tab}`"
      :key="tab"
      role="tabpanel"
      :aria-labelledby="`moderation-tab-${tab}`"
      tabindex="0"
    >
      <div class="toolbar">
        <form v-if="tab === 'users'" class="search-filters" @submit.prevent="searchUsers">
          <label class="search">
            Search users
            <input
              v-model="userQuery"
              type="search"
              placeholder="Name or account"
              maxlength="200"
            />
          </label>
          <label>
            <span id="moderation-status-label">Status</span>
            <select
              aria-labelledby="moderation-status-label"
              :value="view.restriction"
              @change="changeRestriction"
            >
              <option value="all">All statuses</option>
              <option value="none">Unrestricted</option>
              <option value="timeout">Timed out</option>
              <option value="ban">Banned</option>
            </select>
          </label>
          <Button type="submit">Search</Button>
        </form>
        <form
          v-else-if="tab === 'feedback'"
          class="search-filters"
          @submit.prevent="searchFeedback"
        >
          <label class="search">
            Search feedback
            <input
              v-model="feedbackQuery"
              type="search"
              placeholder="Feedback title"
              maxlength="200"
            />
          </label>
          <Button type="submit">Search</Button>
        </form>
        <label v-else>
          <span id="moderation-action-label">Action</span>
          <select
            aria-labelledby="moderation-action-label"
            :value="view.action"
            @change="changeAction"
          >
            <option value="">All actions</option>
            <option v-for="[value, name] in actionOptions" :key="value" :value="value">
              {{ name }}
            </option>
          </select>
        </label>
        <label>
          <span id="moderation-period-label">Period</span>
          <select
            aria-labelledby="moderation-period-label"
            :value="view.days"
            @change="changePeriod"
          >
            <option value="">All time</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </select>
        </label>
        <label v-if="tab !== 'users'" class="checkbox-label">
          <input :checked="view.showDeleted" type="checkbox" @change="changeDeleted" />
          Show deleted
        </label>
        <Button :disabled="loading" variant="quiet" @click="load">Refresh</Button>
      </div>
      <div class="result-line">
        <span v-if="overview">{{ overview.totalActions.toLocaleString() }} moderation actions</span>
        <span v-if="tab === 'events' && (view.postId || view.targetUserId)" class="drilldown">
          {{ filteredName }}
          <Button variant="quiet" @click="clearDrilldown">Clear filter</Button>
        </span>
        <Button v-if="tab === 'feedback' && view.showDeleted" variant="quiet" @click="inspect()">
          Browse retained content
        </Button>
      </div>
      <p v-if="confirmed" role="status" class="confirmation-status">
        Action saved for {{ confirmed.target.name }} ·
        {{
          confirmed.target.restriction?.kind === 'ban'
            ? 'Banned'
            : confirmed.target.restriction?.kind === 'timeout'
              ? 'Timed out'
              : 'Unrestricted'
        }}
      </p>
      <Notice v-if="error" role="alert">
        {{ error }}
        <Button @click="load">Retry</Button>
      </Notice>
      <p v-if="loading" role="status">Loading {{ tab === 'events' ? 'events' : tab }}…</p>
      <FeedbackModerationUserTable
        v-if="tab === 'users' && overview"
        :users="overview.users"
        :sort="view.userSort"
        @sort="sortUsers"
        @drilldown="drilldown('', $event.userId)"
        @contextmenu="openUserMenu"
      >
        <template #menu="{ user }">
          <FeedbackUserModeration
            :ref="(value) => setUserMenu(user.userId, value)"
            :user-id="user.userId"
            :name="user.name"
            @changed="applyConfirmed"
          />
        </template>
      </FeedbackModerationUserTable>
      <FeedbackModerationFeedbackTable
        v-else-if="tab === 'feedback' && overview"
        :feedback="overview.feedback"
        :show-deleted="view.showDeleted"
        @drilldown="drilldown($event.postId, '')"
        @inspect="inspect"
      >
        <template #link="{ post }">
          <NuxtLink :to="`/feedback/${post.publicId}`">{{ post.title }}</NuxtLink>
        </template>
      </FeedbackModerationFeedbackTable>
      <FeedbackModerationEventTable v-else-if="tab === 'events' && events" :events="events.items" />
      <nav class="pagination" aria-label="Moderation pages">
        <Button
          v-if="tab === 'events' && view.cursor"
          :disabled="loading"
          variant="quiet"
          @click="latestEvents"
        >
          Latest
        </Button>
        <Button :disabled="loading || !hasPrevious" variant="quiet" @click="movePage(-1)">
          Previous
        </Button>
        <span>{{ pageLabel }}</span>
        <Button :disabled="loading || !hasNext" variant="quiet" @click="movePage(1)">Next</Button>
      </nav>
      <FeedbackModerationInspection
        v-if="tab === 'feedback' && view.showDeleted && inspectionOpen"
        :key="selectedInspection ?? 'browse'"
        :post-public-id="selectedInspection"
        @close="closeInspection"
      />
    </section>
  </div>
</template>

<style scoped>
.workspace,
[role='tabpanel'] {
  min-width: 0;
}
.tabs {
  display: flex;
  gap: 1.5rem;
  border-bottom: 1px solid var(--color-border);
  margin-bottom: 1rem;
}
.tabs button {
  border: 0;
  border-bottom: 3px solid transparent;
  padding: 0.6rem 0.1rem;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}
.tabs button[aria-selected='true'] {
  border-bottom-color: var(--color-accent);
  color: var(--color-text);
  font-weight: var(--font-weight-semibold);
}
.toolbar,
.search-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 0.65rem;
}
.toolbar {
  margin-bottom: 0.65rem;
}
.toolbar select {
  appearance: none;
  padding-right: 36px;
  background-image:
    linear-gradient(45deg, transparent 40%, currentColor 40%, currentColor 60%, transparent 60%),
    linear-gradient(135deg, transparent 40%, currentColor 40%, currentColor 60%, transparent 60%);
  background-position:
    right 17px center,
    right 12px center;
  background-size: 6px 6px;
  background-repeat: no-repeat;
}
@media (forced-colors: active) {
  .toolbar select {
    appearance: auto;
    background-image: none;
  }
}
.search-filters {
  flex: 1;
}
.toolbar label {
  display: grid;
  gap: 0.2rem;
  font-size: 0.8rem;
}
.toolbar .search {
  flex: 1;
  min-width: 10rem;
}
.toolbar input[type='search'] {
  width: 100%;
  min-width: 0;
}
.toolbar .checkbox-label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding-bottom: 0.6rem;
  white-space: nowrap;
}
.result-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 2rem;
  margin-bottom: 0.4rem;
  color: var(--color-text-muted);
  font-size: 0.8rem;
}
.drilldown {
  display: inline-flex;
  gap: 0.5rem;
  align-items: center;
}
.pagination {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 0.7rem;
  margin-top: 0.6rem;
  font-size: 0.8rem;
}
</style>
