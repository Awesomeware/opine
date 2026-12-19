<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type {
  InspectionPostPage,
  InspectionDetail,
} from '../../../shared/review/inspection-contracts'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackWriteError } from '../../api/errors'
import FeedbackText from '../../components/FeedbackText.vue'

const posts = ref<InspectionPostPage | null>(null)
const detail = ref<InspectionDetail | null>(null)
const selected = ref('')
const kind = ref('comments')
const error = ref('')
const detailError = ref('')
const loading = ref(false)
const detailLoading = ref(false)
const heading = ref<HTMLHeadingElement | null>(null)
const listScope = useRequestScope()
const detailScope = useRequestScope()

async function loadPosts(append = false) {
  const current = listScope.startRequest()
  loading.value = true
  error.value = ''
  try {
    const result = await $fetch<InspectionPostPage>('/api/feedback/moderation/content', {
      query: { showDeleted: true, cursor: append ? posts.value?.nextCursor : undefined },
    })
    if (current())
      posts.value = {
        ...result,
        posts: append ? [...(posts.value?.posts ?? []), ...result.posts] : result.posts,
      }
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
void loadPosts()
</script>

<template>
  <section aria-labelledby="inspection-heading">
    <h2 id="inspection-heading">Inspect retained content</h2>
    <p>
      Read-only moderator view, including deleted content. Uncheck Show deleted to close this view.
      Nothing here restores content or changes public counts.
    </p>
    <p v-if="error" role="alert">
      {{ error }}
      <Button @click="loadPosts()">Retry retained content</Button>
    </p>
    <p v-if="loading" role="status">Loading retained content…</p>
    <ul>
      <li v-for="post in posts?.posts ?? []" :key="post.id">
        <Button variant="quiet" @click="inspect(post.publicId)">{{ post.title }}</Button>
        · {{ post.author.name }}
        <strong v-if="post.archivedAt">· Deleted</strong>
      </li>
    </ul>
    <Button v-if="posts?.nextCursor" :disabled="loading" @click="loadPosts(true)">
      Load more retained feedback
    </Button>
    <p v-if="detailError" role="alert">
      {{ detailError }}
      <Button @click="loadDetail()">Retry inspection</Button>
    </p>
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
