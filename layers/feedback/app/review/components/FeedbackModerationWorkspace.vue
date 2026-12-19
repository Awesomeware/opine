<script setup lang="ts">
import { ref, watch, type ComponentPublicInstance } from 'vue'
import type {
  ModerationOverview,
  ModerationEventsPage,
} from '../../../shared/review/moderation-contracts'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackWriteError } from '../../api/errors'
import { preservesNativeContext } from '../utils/native-context'
import FeedbackUserModeration from './FeedbackUserModeration.vue'
import FeedbackModerationInspection from './FeedbackModerationInspection.vue'

const userMenus = new Map<string, InstanceType<typeof FeedbackUserModeration>>()
function setUserMenu(id: string, value: Element | ComponentPublicInstance | null) {
  if (value) userMenus.set(id, value as InstanceType<typeof FeedbackUserModeration>)
  else userMenus.delete(id)
}
function openUserMenu(event: MouseEvent, id: string) {
  if (preservesNativeContext(event)) return
  event.preventDefault()
  userMenus.get(id)?.open()
}
function firstFeedback() {
  feedbackOffset.value = 0
  void loadOverview()
}
function firstUsers() {
  userOffset.value = 0
  void loadOverview()
}
const showDeleted = ref(false)
const days = ref('')
const overview = ref<ModerationOverview | null>(null)
const events = ref<ModerationEventsPage | null>(null)
const error = ref('')
const eventError = ref('')
const loading = ref(false)
const eventsLoading = ref(false)
const postId = ref('')
const targetUserId = ref('')
const feedbackOffset = ref(0)
const userOffset = ref(0)
const overviewScope = useRequestScope()
const eventsScope = useRequestScope()

async function loadOverview() {
  const current = overviewScope.startRequest()
  overview.value = null
  error.value = ''
  loading.value = true
  try {
    const result = await $fetch<ModerationOverview>('/api/feedback/moderation/overview', {
      query: {
        showDeleted: showDeleted.value,
        days: days.value || undefined,
        feedbackOffset: feedbackOffset.value,
        userOffset: userOffset.value,
      },
    })
    if (current()) overview.value = result
  } catch (failure) {
    if (current()) error.value = feedbackWriteError(failure)
  } finally {
    if (current()) loading.value = false
  }
}

async function loadEvents(append = false) {
  const current = eventsScope.startRequest()
  const cursor = append ? events.value?.nextCursor : undefined
  if (!append) events.value = null
  eventError.value = ''
  eventsLoading.value = true
  try {
    const result = await $fetch<ModerationEventsPage>('/api/feedback/moderation/events', {
      query: {
        showDeleted: showDeleted.value,
        days: days.value || undefined,
        postId: postId.value || undefined,
        targetUserId: targetUserId.value || undefined,
        cursor,
      },
    })
    if (current())
      events.value = {
        ...result,
        items: append ? [...(events.value?.items ?? []), ...result.items] : result.items,
      }
  } catch (failure) {
    if (current()) eventError.value = feedbackWriteError(failure)
  } finally {
    if (current()) eventsLoading.value = false
  }
}

function refresh() {
  void loadOverview()
  void loadEvents()
}
function filterEvents(post = '', user = '') {
  postId.value = post
  targetUserId.value = user
  void loadEvents()
}
function changePeriod() {
  feedbackOffset.value = 0
  userOffset.value = 0
  refresh()
}
function nextFeedback() {
  feedbackOffset.value = overview.value?.nextFeedbackOffset ?? 0
  void loadOverview()
}
function nextUsers() {
  userOffset.value = overview.value?.nextUserOffset ?? 0
  void loadOverview()
}
function label(value: string) {
  return value.replace(/^feedback\./, '').replaceAll(/[._-]/g, ' ')
}
watch(showDeleted, changePeriod, { immediate: true })
</script>

<template>
  <div class="workspace">
    <p>
      Private tools for community managers. Counts describe moderation activity, not evidence of
      misconduct.
    </p>
    <div class="filters">
      <label>
        <input v-model="showDeleted" type="checkbox" />
        Show deleted
      </label>
      <label>
        Period
        <select v-model="days" @change="changePeriod">
          <option value="">All time</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
      </label>
      <Button :disabled="loading || eventsLoading" @click="refresh">Refresh moderation</Button>
    </div>
    <p v-if="error" role="alert">
      {{ error }}
      <Button @click="loadOverview">Retry overview</Button>
    </p>
    <p v-if="loading" role="status">Loading overview…</p>
    <template v-if="overview">
      <p>
        <strong>{{ overview.totalActions }} moderation actions</strong>
        . Each changed action counts once. Delete plus timeout counts as two actions in one
        intervention. Hide-all counts each archived resource; timeout and ban counts are included in
        user totals.
      </p>
      <section aria-labelledby="feedback-actions-heading">
        <h2 id="feedback-actions-heading">Feedback with moderation actions</h2>
        <ul class="rows">
          <li v-for="post in overview.feedback" :key="post.postId">
            <span>
              <NuxtLink v-if="post.publicId && !post.archived" :to="`/feedback/${post.publicId}`">
                {{ post.title }}
              </NuxtLink>
              <template v-else>{{ post.title ?? 'Unavailable feedback' }}</template>
              <span v-if="post.archived">· Deleted</span>
            </span>
            <Button variant="quiet" @click="filterEvents(post.postId)">
              {{ post.count }} actions
            </Button>
          </li>
        </ul>
        <p v-if="!overview.feedback.length">No matching feedback actions.</p>
        <Button v-if="overview.nextFeedbackOffset !== null" @click="nextFeedback">
          Next feedback
        </Button>
        <Button v-if="feedbackOffset" @click="firstFeedback">First feedback page</Button>
      </section>
      <section aria-labelledby="moderated-users-heading">
        <h2 id="moderated-users-heading">Users ranked by moderation actions</h2>
        <ul class="rows">
          <li
            v-for="user in overview.users"
            :key="user.userId"
            @contextmenu="openUserMenu($event, user.userId)"
          >
            <div>
              <strong>{{ user.name }}</strong>
              <small>Account {{ user.userId }}</small>
              <span v-if="user.restriction">
                {{
                  user.restriction.kind === 'ban'
                    ? 'Permanently banned'
                    : `Timed out until ${new Date(user.restriction.expiresAt!).toLocaleString()}`
                }}
              </span>
            </div>
            <Button variant="quiet" @click="filterEvents('', user.userId)">
              {{ user.totalActions }} actions · {{ user.timeoutCount }} timeouts ·
              {{ user.banCount }} bans
            </Button>
            <FeedbackUserModeration
              :ref="(value) => setUserMenu(user.userId, value)"
              :user-id="user.userId"
              :name="user.name"
              @changed="refresh"
            />
          </li>
        </ul>
        <p v-if="!overview.users.length">No matching users.</p>
        <Button v-if="overview.nextUserOffset !== null" @click="nextUsers">Next users</Button>
        <Button v-if="userOffset" @click="firstUsers">First user page</Button>
      </section>
    </template>
    <section aria-labelledby="moderation-history-heading">
      <h2 id="moderation-history-heading">Moderation event log</h2>
      <p v-if="postId || targetUserId">
        Filtered by {{ postId ? 'feedback' : 'account' }}.
        <Button variant="quiet" @click="filterEvents()">Show all events</Button>
      </p>
      <p v-if="eventError" role="alert">
        {{ eventError }}
        <Button @click="loadEvents()">Retry events</Button>
      </p>
      <p v-if="eventsLoading" role="status">Loading events…</p>
      <ol class="events">
        <li
          v-for="(event, index) in events?.items ?? []"
          :key="event.id"
          :class="{
            grouped:
              event.details?.interventionId &&
              event.details.interventionId === events?.items[index - 1]?.details?.interventionId,
          }"
        >
          <p>
            <strong>{{ label(event.eventType) }}</strong>
            ·
            <time :datetime="event.createdAt">
              {{ new Date(event.createdAt).toLocaleString() }}
            </time>
          </p>
          <p>
            {{ event.actor?.name ?? 'System' }}
            <template v-if="event.target">
              → {{ event.target.name }} · Account {{ event.target.id }}
            </template>
          </p>
          <p v-if="event.post">
            {{ event.post.title ?? 'Unavailable feedback' }}
            <span v-if="event.post.archived">· Deleted</span>
          </p>
          <p v-if="event.details?.note" class="note">Private note: {{ event.details.note }}</p>
          <p v-if="event.details?.expiresAt">
            Timeout expiry: {{ new Date(event.details.expiresAt).toLocaleString() }}
          </p>
          <p v-if="event.details?.hidden">
            Archived {{ event.details.hidden.posts }} posts,
            {{ event.details.hidden.comments }} contributions,
            {{ event.details.hidden.reactions }} reactions and
            {{ event.details.hidden.responses }} responses.
          </p>
          <small v-if="event.details?.interventionId">
            Intervention {{ event.details.interventionId }}
          </small>
        </li>
      </ol>
      <p v-if="events && !events.items.length">No matching moderation events.</p>
      <Button v-if="events?.nextCursor" :disabled="eventsLoading" @click="loadEvents(true)">
        Load more events
      </Button>
    </section>
    <FeedbackModerationInspection v-if="showDeleted" :key="String(showDeleted)" />
  </div>
</template>

<style scoped>
.workspace {
  display: grid;
  gap: 1.5rem;
}
.filters,
.rows li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}
.filters label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.rows,
.events {
  list-style: none;
  padding: 0;
}
.rows li,
.events li {
  padding: 1rem 0;
  border-bottom: 1px solid var(--color-border);
}
.rows li > :first-child {
  flex: 1;
  min-width: 12rem;
}
small {
  display: block;
  color: var(--color-text-muted);
  overflow-wrap: anywhere;
}
.events p {
  margin: 0.25rem 0;
  overflow-wrap: anywhere;
}
.events .grouped {
  margin-left: 1rem;
  border-left: 2px solid var(--color-control-border);
  padding-left: 1rem;
}
.note {
  white-space: pre-wrap;
}
</style>
