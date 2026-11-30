<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import type { ReviewLabel } from '../../../shared/review/private-contracts'
import FeedbackPostRow from '../../posts/components/FeedbackPostRow.vue'
import FeedbackReviewFilters from './FeedbackReviewFilters.vue'
import Button from '../../../../ui/app/components/Button.vue'
import Notice from '../../../../ui/app/components/Notice.vue'
import { useFeedbackReviewQueue } from '../composables/useFeedbackReviewQueue'
import FeedbackReviewLabel from './FeedbackReviewLabel.vue'

const {
  selected,
  bulkLabel,
  saving,
  writeError,
  message,
  selectAll,
  setLabel: saveLabel,
  applyLabels: saveLabels,
  filters,
  applied,
  posts,
  tags,
  tagsError,
  tagsLoading,
  loadTags,
  cursor,
  loading,
  loaded,
  error,
  load,
  apply,
} = useFeedbackReviewQueue()

const queueTitle = computed(() => {
  return {
    unlabelled: 'Unlabelled feedback',
    needs_action: 'Needs action',
    resolved: 'Resolved feedback',
    all: 'All feedback',
  }[applied.value.queue]
})

const heading = ref<HTMLHeadingElement | null>(null)

async function setLabel(postPublicId: string, label: ReviewLabel | null) {
  const focused = document.activeElement
  await saveLabel(postPublicId, label)
  await nextTick()
  if (focused && !focused.isConnected) heading.value?.focus()
}

async function applyLabels() {
  const focused = document.activeElement
  await saveLabels()
  await nextTick()
  if (focused && !focused.isConnected) heading.value?.focus()
}

const items = ref<HTMLOListElement | null>(null)

async function loadMore() {
  const previousCount = posts.value.length
  const focusedElement = document.activeElement
  await load(true)
  await nextTick()
  if (
    !error.value &&
    (document.activeElement === focusedElement || document.activeElement === document.body)
  ) {
    const firstNewItem = items.value?.children.item(previousCount)
    if (firstNewItem instanceof HTMLElement) {
      firstNewItem.focus()
    }
  }
}
</script>
<template>
  <p class="queue-intro">
    Private labels help community managers organize feedback. Comments and responses never change a
    label.
  </p>
  <FeedbackReviewFilters
    v-model:tags="filters.tags"
    v-model:queue="filters.queue"
    v-model:sort="filters.sort"
    :available-tags="tags"
    :tags-unavailable="tagsLoading || !!tagsError"
    @apply="apply"
  />
  <Notice v-if="tagsError" class="queue-notice" as="div" role="alert">
    <p>{{ tagsError }}</p>
    <Button :busy="tagsLoading" @click="loadTags">Retry tags</Button>
  </Notice>
  <div class="queue-heading">
    <h2 ref="heading" tabindex="-1">{{ queueTitle }}</h2>
    <p>
      {{
        {
          oldest: 'Oldest feedback first',
          newest_activity: 'Newest activity first',
          most_comments: 'Most comments first',
        }[applied.sort]
      }}
      <span v-if="loaded">· {{ posts.length }} shown</span>
    </p>
  </div>
  <Notice v-if="error" class="queue-notice" as="div" role="alert">
    <p>{{ error }}</p>
    <Button type="button" @click="load()">Retry queue</Button>
  </Notice>
  <p v-if="loading" class="queue-progress" role="status">Loading queue…</p>
  <div v-else-if="loaded && !posts.length && !error" class="empty-state" role="status">
    <h3>No feedback matches these filters.</h3>
    <p>Choose another queue or clear tags to broaden the results.</p>
  </div>
  <form v-if="posts.length" class="bulk-actions" @submit.prevent="applyLabels">
    <label>
      <input
        type="checkbox"
        :checked="
          !!posts.length && posts.slice(0, 100).every((post) => selected.includes(post.publicId))
        "
        :disabled="saving || loading"
        @change="selectAll(($event.target as HTMLInputElement).checked)"
      />
      Select all shown (up to 100)
    </label>
    <div class="field">
      <label for="bulk-review-label">Label for selected feedback</label>
      <select id="bulk-review-label" v-model="bulkLabel" :disabled="saving">
        <option value="">Unlabelled (clear label)</option>
        <option value="needs_action">Needs action</option>
        <option value="resolved">Resolved</option>
      </select>
    </div>
    <Button type="submit" :busy="saving" :disabled="loading || !selected.length">
      Apply label to selected
    </Button>
    <span>{{ selected.length }} selected</span>
  </form>
  <Notice v-if="writeError" role="alert">{{ writeError }}</Notice>
  <p v-if="message" role="status">{{ message }}</p>
  <ol ref="items" class="feedback-list" :aria-label="queueTitle">
    <li v-for="post in posts" :key="post.id" tabindex="-1">
      <label class="select-post">
        <input
          v-model="selected"
          type="checkbox"
          :value="post.publicId"
          :aria-label="`Select ${post.title}`"
          :disabled="saving || (selected.length >= 100 && !selected.includes(post.publicId))"
        />
        Select
      </label>
      <FeedbackPostRow :post="post">
        <template #review>
          <FeedbackReviewLabel
            :review="post"
            :busy="saving || loading"
            @change="setLabel(post.publicId, $event)"
          />
        </template>
        <template #title>
          <NuxtLink :to="`/feedback/${post.publicId}`">{{ post.title }}</NuxtLink>
        </template>
      </FeedbackPostRow>
    </li>
  </ol>
  <div v-if="cursor" class="load-more">
    <Button type="button" :busy="loading" :disabled="saving" @click="loadMore">
      Load more review items
    </Button>
  </div>
</template>

<style scoped>
.bulk-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 1rem;
  padding: 1rem 0;
}
.select-post {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding-top: 1rem;
  font-size: 0.85rem;
}

.queue-intro {
  color: var(--color-text-muted);
  margin: 0 0 24px;
}
.queue-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 16px;
  margin: 28px 0 12px;
}
.queue-heading h2 {
  margin: 0;
  font-family: var(--font-body);
  font-size: 1.05rem;
}
.queue-heading p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.85rem;
}
.feedback-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.feedback-list:not(:empty) {
  border-top: 1px solid var(--color-border);
}
.queue-notice {
  margin-top: 16px;
}
.queue-progress {
  color: var(--color-text-muted);
}
.empty-state {
  padding: 32px 20px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  text-align: center;
}
.empty-state h3 {
  margin: 0 0 8px;
  font-size: 1rem;
}
.empty-state p {
  margin: 0;
  color: var(--color-text-muted);
}
.load-more {
  text-align: center;
  margin: 28px 0;
}
</style>
