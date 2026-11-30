<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import FeedbackPostRow from '../../posts/components/FeedbackPostRow.vue'
import FeedbackReviewFilters from './FeedbackReviewFilters.vue'
import Button from '../../../../ui/app/components/Button.vue'
import Notice from '../../../../ui/app/components/Notice.vue'
import { useFeedbackReviewQueue } from '../composables/useFeedbackReviewQueue'
import Badge from '../../../../ui/app/components/Badge.vue'

const {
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
    awaiting_review: 'Awaiting review',
    reviewed: 'Reviewed',
    needs_follow_up: 'Needs follow-up',
    all: 'All feedback',
  }[applied.value.queue]
})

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
    Private review progress for community managers. Opening feedback does not mark it reviewed.
  </p>
  <FeedbackReviewFilters
    v-model:tags="filters.tags"
    v-model:queue="filters.queue"
    :available-tags="tags"
    :tags-unavailable="tagsLoading || !!tagsError"
    @apply="apply"
  />
  <Notice v-if="tagsError" class="queue-notice" as="div" role="alert">
    <p>{{ tagsError }}</p>
    <Button :busy="tagsLoading" @click="loadTags">Retry tags</Button>
  </Notice>
  <div class="queue-heading">
    <h2>{{ queueTitle }}</h2>
    <p>
      Oldest feedback first
      <span v-if="loaded">· {{ posts.length }} shown</span>
    </p>
  </div>
  <Notice v-if="error" class="queue-notice" as="div" role="alert">
    <p>{{ error }}</p>
    <Button type="button" @click="load()">Retry queue</Button>
  </Notice>
  <p v-if="loading" class="queue-progress" role="status">Loading queue…</p>
  <div v-else-if="loaded && !posts.length && !error" class="empty-state" role="status">
    <h3>No feedback needs review with these filters.</h3>
    <p>Choose another queue or clear tags to broaden the results.</p>
  </div>
  <ol ref="items" class="feedback-list" :aria-label="queueTitle">
    <li v-for="post in posts" :key="post.id" tabindex="-1">
      <FeedbackPostRow :post="post">
        <template #review>
          <Badge>
            {{
              post.needsFollowUp
                ? 'Needs follow-up'
                : post.reviewedAt
                  ? 'Reviewed'
                  : 'Awaiting review'
            }}
          </Badge>
        </template>
        <template #title>
          <NuxtLink :to="`/feedback/${post.publicId}`">{{ post.title }}</NuxtLink>
        </template>
      </FeedbackPostRow>
    </li>
  </ol>
  <div v-if="cursor" class="load-more">
    <Button type="button" :busy="loading" @click="loadMore">Load more review items</Button>
  </div>
</template>

<style scoped>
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
