<script setup lang="ts">
import { computed, nextTick, ref, watch, type ComponentPublicInstance } from 'vue'
import { moderationActionOptions as actionOptions } from '../utils/moderation-labels'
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
type Tab = (typeof tabs)[number]['id']
type UserSort = 'actions' | 'timeouts' | 'bans'
const route = useRoute()
const tab = computed<Tab>(() =>
  route.query.tab === 'feedback' || route.query.tab === 'events' ? route.query.tab : 'users',
)
const tabButtons = ref<HTMLButtonElement[]>([])
const userMenus = new Map<string, InstanceType<typeof FeedbackUserModeration>>()
const showDeleted = ref(false)
const days = ref('')
const userQuery = ref('')
const appliedUserQuery = ref('')
const restriction = ref('all')
const userSort = ref<UserSort>('actions')
const feedbackQuery = ref('')
const appliedFeedbackQuery = ref('')
const action = ref('')
const postId = ref('')
const targetUserId = ref('')
const filteredName = ref('')
const feedbackOffset = ref(0)
const userOffset = ref(0)
const eventCursors = ref<(string | undefined)[]>([undefined])
const eventPage = ref(0)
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

function setUserMenu(id: string, value: Element | ComponentPublicInstance | null) {
  if (value) userMenus.set(id, value as InstanceType<typeof FeedbackUserModeration>)
  else userMenus.delete(id)
}
function openUserMenu(event: MouseEvent, id: string) {
  if (preservesNativeContext(event)) return
  event.preventDefault()
  userMenus.get(id)?.open()
}
async function selectTab(value: Tab) {
  await navigateTo({ query: { ...route.query, tab: value } })
}
async function tabKeydown(event: KeyboardEvent, index: number) {
  let next = index
  if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
  else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = tabs.length - 1
  else return
  event.preventDefault()
  await selectTab(tabs[next]!.id)
  await nextTick()
  tabButtons.value[next]?.focus()
}
async function fetchPanel(retainUsers = false) {
  const current = scope.startRequest()
  if (!retainUsers) overview.value = null
  events.value = null
  error.value = ''
  loading.value = true
  try {
    const common = {
      showDeleted: showDeleted.value,
      days: days.value || undefined,
      limit: pageSize,
    }
    if (tab.value === 'events') {
      const result = await $fetch<ModerationEventsPage>('/api/feedback/moderation/events', {
        query: {
          ...common,
          postId: postId.value || undefined,
          targetUserId: targetUserId.value || undefined,
          action: action.value || undefined,
          cursor: eventCursors.value[eventPage.value],
        },
      })
      if (current()) events.value = result
    } else {
      const result = await $fetch<ModerationOverview>('/api/feedback/moderation/overview', {
        query: {
          ...common,
          feedbackOffset: feedbackOffset.value,
          userOffset: userOffset.value,
          userQuery: appliedUserQuery.value || undefined,
          restriction: restriction.value === 'all' ? undefined : restriction.value,
          userSort: userSort.value,
          feedbackQuery: appliedFeedbackQuery.value || undefined,
        },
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
  if (overview.value) {
    overview.value = {
      ...overview.value,
      users: overview.value.users.map((user) =>
        user.userId === result.target.userId ? { ...user, ...result.target } : user,
      ),
    }
  }
  await fetchPanel(true)
  await nextTick()
  if (document.activeElement === document.body)
    tabButtons.value[tabs.findIndex((item) => item.id === tab.value)]?.focus()
}
function resetEventPage() {
  eventCursors.value = [undefined]
  eventPage.value = 0
}
function changeCommonFilter() {
  if (!showDeleted.value && postId.value) filteredName.value = 'Selected feedback'
  userOffset.value = 0
  feedbackOffset.value = 0
  resetEventPage()
  inspectionOpen.value = false
  void load()
}
function searchUsers() {
  appliedUserQuery.value = userQuery.value.trim()
  userOffset.value = 0
  void load()
}
function sortUsers(value: UserSort) {
  userSort.value = value
  userOffset.value = 0
  // Keep the header mounted without moving focus after a delayed response.
  void fetchPanel(true)
}
function searchFeedback() {
  appliedFeedbackQuery.value = feedbackQuery.value.trim()
  feedbackOffset.value = 0
  void load()
}
async function drilldown(post: string, user: string, name: string) {
  postId.value = post
  targetUserId.value = user
  filteredName.value = name
  action.value = ''
  resetEventPage()
  if (tab.value === 'events') void load()
  else await selectTab('events')
  await nextTick()
  tabButtons.value[2]?.focus()
}
function clearDrilldown() {
  postId.value = ''
  targetUserId.value = ''
  filteredName.value = ''
  resetEventPage()
  void load()
}
function changeAction() {
  resetEventPage()
  void load()
}
function movePage(direction: -1 | 1) {
  if (tab.value === 'users')
    userOffset.value =
      direction === 1
        ? (overview.value?.nextUserOffset ?? userOffset.value)
        : Math.max(0, userOffset.value - pageSize)
  else if (tab.value === 'feedback')
    feedbackOffset.value =
      direction === 1
        ? (overview.value?.nextFeedbackOffset ?? feedbackOffset.value)
        : Math.max(0, feedbackOffset.value - pageSize)
  else {
    if (direction === 1 && events.value?.nextCursor)
      eventCursors.value[eventPage.value + 1] = events.value.nextCursor
    eventPage.value = Math.max(0, eventPage.value + direction)
  }
  void load()
}
const pageNumber = computed(() =>
  tab.value === 'users'
    ? userOffset.value / pageSize + 1
    : tab.value === 'feedback'
      ? feedbackOffset.value / pageSize + 1
      : eventPage.value + 1,
)
const hasNext = computed(() =>
  tab.value === 'users'
    ? overview.value?.nextUserOffset != null
    : tab.value === 'feedback'
      ? overview.value?.nextFeedbackOffset != null
      : !!events.value?.nextCursor,
)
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
  tab,
  () => {
    inspectionOpen.value = false
    void load()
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
              v-model="restriction"
              @change="searchUsers"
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
          <select aria-labelledby="moderation-action-label" v-model="action" @change="changeAction">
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
            v-model="days"
            @change="changeCommonFilter"
          >
            <option value="">All time</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </select>
        </label>
        <label v-if="tab !== 'users'" class="checkbox-label">
          <input v-model="showDeleted" type="checkbox" @change="changeCommonFilter" />
          Show deleted
        </label>
        <Button :disabled="loading" variant="quiet" @click="load">Refresh</Button>
      </div>
      <div class="result-line">
        <span v-if="overview">{{ overview.totalActions.toLocaleString() }} moderation actions</span>
        <span v-if="tab === 'events' && (postId || targetUserId)" class="drilldown">
          {{ filteredName || (postId ? 'Selected feedback' : 'Selected account') }}
          <Button variant="quiet" @click="clearDrilldown">Clear filter</Button>
        </span>
        <Button v-if="tab === 'feedback' && showDeleted" variant="quiet" @click="inspect()">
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
      <p v-if="error" role="alert">
        {{ error }}
        <Button @click="load">Retry</Button>
      </p>
      <p v-if="loading" role="status">Loading {{ tab === 'events' ? 'events' : tab }}…</p>
      <FeedbackModerationUserTable
        v-if="tab === 'users' && overview"
        :users="overview.users"
        :sort="userSort"
        @sort="sortUsers"
        @drilldown="drilldown('', $event.userId, $event.name)"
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
        :show-deleted="showDeleted"
        @drilldown="drilldown($event.postId, '', $event.title ?? 'Unavailable feedback')"
        @inspect="inspect"
      >
        <template #link="{ post }">
          <NuxtLink :to="`/feedback/${post.publicId}`">{{ post.title }}</NuxtLink>
        </template>
      </FeedbackModerationFeedbackTable>
      <FeedbackModerationEventTable v-else-if="tab === 'events' && events" :events="events.items" />
      <nav class="pagination" aria-label="Moderation pages">
        <Button :disabled="loading || pageNumber === 1" variant="quiet" @click="movePage(-1)">
          Previous
        </Button>
        <span>Page {{ pageNumber }}</span>
        <Button :disabled="loading || !hasNext" variant="quiet" @click="movePage(1)">Next</Button>
      </nav>
      <FeedbackModerationInspection
        v-if="tab === 'feedback' && showDeleted && inspectionOpen"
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
