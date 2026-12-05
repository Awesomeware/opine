<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import type { ReviewLabel } from '../../../shared/review/private-contracts'
import FeedbackReviewFilters from './FeedbackReviewFilters.vue'
import FeedbackReviewRow from './FeedbackReviewRow.vue'
import Button from '../../../../ui/app/components/Button.vue'
import Checkbox from '../../../../ui/app/components/Checkbox.vue'
import ListPanel from '../../../../ui/app/components/ListPanel.vue'
import SelectionToolbar from '../../../../ui/app/components/SelectionToolbar.vue'
import Notice from '../../../../ui/app/components/Notice.vue'
import { useFeedbackReviewQueue } from '../composables/useFeedbackReviewQueue'

const {
  selected,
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

const queueTitle = computed(
  () =>
    ({
      unlabelled: 'Unlabelled feedback',
      needs_action: 'Needs action',
      resolved: 'Resolved feedback',
      all: 'All feedback',
    })[applied.value.queue],
)
const description = computed(() => {
  const order = {
    oldest: 'Oldest feedback first',
    newest_activity: 'Newest activity first',
    most_comments: 'Most member comments since last official response first',
  }[applied.value.sort]
  return loaded.value ? `${order} · ${posts.value.length} shown` : order
})
const allSelected = computed(
  () =>
    !!posts.value.length &&
    posts.value.slice(0, 100).every((post) => selected.value.includes(post.publicId)),
)
const panel = ref<InstanceType<typeof ListPanel> | null>(null)
const selectAllControl = ref<InstanceType<typeof Checkbox> | null>(null)
const queue = ref<HTMLElement | null>(null)

function selectPost(id: string, checked: boolean) {
  if (saving.value || loading.value) return
  if (checked && selected.value.length < 100 && !selected.value.includes(id)) {
    selected.value.push(id)
  } else if (!checked) {
    selected.value = selected.value.filter((selectedId) => selectedId !== id)
  }
}

async function clearSelection() {
  selected.value = []
  await nextTick()
  selectAllControl.value?.focus()
}

async function setLabel(postPublicId: string, label: ReviewLabel | null) {
  const focused = document.activeElement
  await saveLabel(postPublicId, label)
  await nextTick()
  if (document.activeElement !== document.body && document.activeElement !== focused) return
  if (focused instanceof HTMLElement && focused.isConnected) focused.focus()
  else panel.value?.focus()
}

async function applyLabels(label: ReviewLabel | null) {
  const focused = document.activeElement
  await saveLabels(label)
  await nextTick()
  if (document.activeElement !== document.body && document.activeElement !== focused) return
  if (focused instanceof HTMLElement && focused.isConnected) focused.focus()
  else {
    if (posts.value.length) selectAllControl.value?.focus()
    else panel.value?.focus()
  }
}

async function loadMore() {
  const previousCount = posts.value.length
  const focusedElement = document.activeElement
  await load(true)
  await nextTick()
  if (
    !error.value &&
    (document.activeElement === focusedElement || document.activeElement === document.body)
  ) {
    queue.value?.querySelectorAll<HTMLElement>('.list-row')[previousCount]?.focus()
  }
}
</script>

<template>
  <p class="queue-intro">
    Review states are visible only to community managers. Comments and responses never change them.
  </p>
  <FeedbackReviewFilters
    v-model:topics="filters.topics"
    v-model:intents="filters.intents"
    v-model:search="filters.q"
    v-model:queue="filters.queue"
    v-model:sort="filters.sort"
    :available-tags="tags"
    :tags-unavailable="tagsLoading || !!tagsError"
    @apply="apply"
  />
  <Notice v-if="tagsError" class="queue-notice" as="div" role="alert">
    <p>{{ tagsError }}</p>
    <Button :busy="tagsLoading" @click="loadTags">Retry topics</Button>
  </Notice>
  <Notice v-if="error" class="queue-notice" as="div" role="alert">
    <p>{{ error }}</p>
    <Button @click="load()">Retry queue</Button>
  </Notice>
  <Notice v-if="writeError" class="queue-notice" role="alert">{{ writeError }}</Notice>
  <p class="queue-announcement" role="status">{{ message }}</p>
  <div ref="queue" class="queue-results">
    <ListPanel
      ref="panel"
      :title="queueTitle"
      :description="description"
      :loading="loading"
      :empty="loaded && !posts.length && !error"
    >
      <template #loading>Loading queue…</template>
      <template #empty>
        <p role="status">
          No feedback matches these filters. Choose another queue or clear filters.
        </p>
      </template>
      <template v-if="posts.length" #toolbar>
        <div class="queue-selection">
          <Checkbox
            ref="selectAllControl"
            label="Select all shown (up to 100)"
            :model-value="allSelected"
            :indeterminate="selected.length > 0 && !allSelected"
            :disabled="saving || loading"
            @update:model-value="selectAll"
          />
          <SelectionToolbar
            v-if="selected.length"
            :count="selected.length"
            :disabled="saving || loading"
            @clear="clearSelection"
          >
            <template #actions>
              <Button :disabled="saving || loading" @click="applyLabels('needs_action')">
                Needs action
              </Button>
              <Button :disabled="saving || loading" @click="applyLabels('resolved')">
                Resolve
              </Button>
              <Button :disabled="saving || loading" @click="applyLabels(null)">
                Clear review state
              </Button>
            </template>
          </SelectionToolbar>
        </div>
      </template>
      <FeedbackReviewRow
        v-for="post in posts"
        :key="post.id"
        :post="post"
        tabindex="-1"
        :selected="selected.includes(post.publicId)"
        :disabled="saving || loading"
        :selection-disabled="selected.length >= 100 && !selected.includes(post.publicId)"
        @select="selectPost(post.publicId, $event)"
        @change="setLabel(post.publicId, $event)"
      >
        <template #title>
          <NuxtLink :to="`/feedback/${post.publicId}`">{{ post.title }}</NuxtLink>
        </template>
        <template #response>
          <NuxtLink :to="`/feedback/${post.publicId}?response=${post.latestResponsePublicId}`">
            Official response
          </NuxtLink>
        </template>
      </FeedbackReviewRow>
      <template v-if="cursor" #footer>
        <Button :busy="loading" :disabled="saving" @click="loadMore">Load more review items</Button>
      </template>
    </ListPanel>
  </div>
</template>

<style scoped>
.queue-announcement {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

.queue-intro {
  color: var(--color-text-muted);
  margin: 0 0 24px;
}
.queue-notice {
  margin-top: 16px;
}
.queue-results {
  margin-top: 24px;
}
.queue-selection {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
}
</style>
