<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import { nextTick, ref, watch } from 'vue'
import Button from '../../../../ui/app/components/Button.vue'
import type {
  InspectionPostPage,
  InspectionDetail,
} from '../../../shared/review/inspection-contracts'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackWriteError } from '../../api/errors'
import FeedbackText from '../../components/FeedbackText.vue'

const props = defineProps<{ postPublicId?: string }>()
const emit = defineEmits<{ close: [] }>()

const posts = ref<InspectionPostPage | null>(null)
const detail = ref<InspectionDetail | null>(null)
const selected = ref('')
const kind = ref('comments')
const error = ref('')
const detailError = ref('')
const loading = ref(false)
const detailLoading = ref(false)
const heading = ref<HTMLHeadingElement | null>(null)
const pageCursors = ref<(string | undefined)[]>([undefined])
const pageIndex = ref(0)
const listScope = useRequestScope()
const detailScope = useRequestScope()

async function loadPosts() {
  const current = listScope.startRequest()
  loading.value = true
  posts.value = null
  error.value = ''
  try {
    const result = await $fetch<InspectionPostPage>('/api/feedback/moderation/content', {
      query: { showDeleted: true, cursor: pageCursors.value[pageIndex.value] },
    })
    if (current()) posts.value = result
  } catch (failure) {
    if (current()) error.value = feedbackWriteError(failure)
  } finally {
    if (current()) loading.value = false
  }
}

async function loadDetail(append = false) {
  const current = detailScope.startRequest()
  const cursor = append ? detail.value?.nextCursor : undefined
  if (!append) detail.value = null
  detailError.value = ''
  detailLoading.value = true
  try {
    const result = await $fetch<InspectionDetail>(
      `/api/feedback/moderation/content/${encodeURIComponent(selected.value)}`,
      { query: { showDeleted: true, kind: kind.value, cursor } },
    )
    if (!current()) return
    detail.value = {
      ...result,
      entries: append ? [...(detail.value?.entries ?? []), ...result.entries] : result.entries,
    }
    if (!append) {
      await nextTick()
      heading.value?.focus()
    }
  } catch (failure) {
    if (current()) detailError.value = feedbackWriteError(failure)
  } finally {
    if (current()) detailLoading.value = false
  }
}
function inspect(publicId: string) {
  selected.value = publicId
  kind.value = 'comments'
  void loadDetail()
}
watch(kind, () => {
  if (selected.value) void loadDetail()
})
function nextPage() {
  const cursor = posts.value?.nextCursor
  if (!cursor) return
  pageCursors.value[pageIndex.value + 1] = cursor
  pageIndex.value++
  void loadPosts()
}
function previousPage() {
  pageIndex.value--
  void loadPosts()
}
watch(
  () => props.postPublicId,
  (publicId) => {
    listScope.startRequest()
    detailScope.startRequest()
    loading.value = false
    detailLoading.value = false
    error.value = ''
    detailError.value = ''
    pageCursors.value = [undefined]
    pageIndex.value = 0
    posts.value = null
    detail.value = null
    selected.value = publicId ?? ''
    if (publicId) void loadDetail()
    else void loadPosts()
  },
  { immediate: true },
)
</script>

<template>
  <section aria-labelledby="inspection-heading">
    <header class="inspection-header">
      <h2 id="inspection-heading">Inspect retained content</h2>
      <Button variant="quiet" @click="emit('close')">Close inspection</Button>
    </header>
    <Notice v-if="error" role="alert">
      {{ error }}
      <Button @click="loadPosts()">Retry retained content</Button>
    </Notice>
    <p v-if="loading" role="status">Loading retained content…</p>
    <template v-if="!postPublicId">
      <div class="table-scroll" role="region" aria-label="Retained feedback" tabindex="0">
        <table>
          <caption class="visually-hidden">Retained feedback</caption>
          <thead>
            <tr>
              <th scope="col">Feedback</th>
              <th scope="col">Author</th>
              <th scope="col">Status</th>
              <th scope="col">Created</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="post in posts?.posts ?? []" :key="post.id">
              <td>
                <button class="text-action" @click="inspect(post.publicId)">
                  {{ post.title }}
                </button>
              </td>
              <td>{{ post.author.name }}</td>
              <td>{{ post.archivedAt ? 'Deleted' : 'Visible' }}</td>
              <td>
                <time :datetime="post.createdAt">
                  {{ new Date(post.createdAt).toLocaleDateString() }}
                </time>
              </td>
            </tr>
            <tr v-if="posts && !posts.posts.length"><td colspan="4">No retained feedback.</td></tr>
          </tbody>
        </table>
      </div>
      <nav class="inspection-pagination" aria-label="Retained feedback pages">
        <Button :disabled="loading || pageIndex === 0" @click="previousPage">Previous</Button>
        <span>Page {{ pageIndex + 1 }}</span>
        <Button :disabled="loading || !posts?.nextCursor" @click="nextPage">Next</Button>
      </nav>
    </template>
    <Notice v-if="detailError" role="alert">
      {{ detailError }}
      <Button @click="loadDetail()">Retry inspection</Button>
    </Notice>
    <p v-if="detailLoading" role="status">Loading inspection…</p>
    <article v-if="detail" class="inspection">
      <h3 ref="heading" tabindex="-1">
        {{ detail.post.title }}
        <span v-if="detail.post.archivedAt">· Deleted</span>
      </h3>
      <p>By {{ detail.post.author.name }}</p>
      <FeedbackText :text="detail.post.description" />
      <FeedbackText v-if="detail.post.desiredImprovement" :text="detail.post.desiredImprovement" />
      <label for="inspection-kind">
        Contributions
        <select id="inspection-kind" v-model="kind">
          <option value="comments">Opinions and discussion</option>
          <option value="responses">Official responses</option>
          <option value="reactions">Reactions</option>
        </select>
      </label>
      <ol>
        <li v-for="entry in detail.entries" :key="entry.id">
          <p>
            <strong>{{ entry.author.name }}</strong>
            · {{ entry.type ?? entry.kind ?? 'Official response' }}
            <strong v-if="entry.archivedAt">· Deleted</strong>
          </p>
          <FeedbackText v-if="entry.body" :text="entry.body" />
          <time :datetime="entry.createdAt">{{ new Date(entry.createdAt).toLocaleString() }}</time>
        </li>
      </ol>
      <p v-if="!detail.entries.length">No contributions of this kind.</p>
      <Button v-if="detail.nextCursor" :disabled="detailLoading" @click="loadDetail(true)">
        Load more retained contributions
      </Button>
    </article>
  </section>
</template>

<style scoped>
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.inspection-header,
.inspection-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.inspection-header h2 {
  font-size: 1.15rem;
  margin: 0;
}
.inspection-header {
  margin-block: 1rem 0.75rem;
}
.inspection-pagination {
  justify-content: flex-end;
  margin-top: 0.75rem;
}
.table-scroll {
  max-width: 100%;
  overflow-x: auto;
}
table {
  width: 100%;
  min-width: 38rem;
  border-collapse: collapse;
  font-size: 0.9rem;
}
th,
td {
  padding: 0.55rem 0.75rem;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: top;
}
th {
  background: var(--color-surface);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}
td:first-child {
  width: 55%;
}
tr:hover td {
  background: var(--color-control-hover);
}
.text-action {
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--color-accent);
  text-align: left;
  text-decoration: underline;
  cursor: pointer;
}
.inspection {
  padding: 1rem;
  margin-top: 1rem;
  border: 1px solid var(--color-control-border);
}
ol {
  list-style: none;
  padding: 0;
}
ol li {
  padding-block: 0.75rem;
  border-bottom: 1px solid var(--color-border);
}
time {
  color: var(--color-text-muted);
  font-size: 0.85rem;
}
</style>
