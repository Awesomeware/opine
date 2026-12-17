<script setup lang="ts">
import type { FeedbackComment } from '../../../shared/discussion/contracts'
import FeedbackOfficialResponse from '../../review/components/FeedbackOfficialResponse.vue'
import { computed, ref, watch, nextTick } from 'vue'
import {
  contributionTypes,
  contributionFilterLabels,
} from '../../../shared/discussion/contribution-types'
import { useFeedbackDiscussion } from '../composables/useFeedbackDiscussion'
import FeedbackContributionItem from './FeedbackContributionItem.vue'
import FeedbackCommentComposer from './FeedbackCommentComposer.vue'

const props = defineProps<{
  postPublicId: string
  owner: string | null
  locked: boolean
}>()
const route = useRoute()
const {
  participation,
  applyCreatedComment,
  entries,
  comments,
  targetResponse,
  target,
  nextCursor,
  loaded,
  loading,
  error,
  targetError,
  filter,
  visibleEntries,
  loadComments,
  retryComments,
  selectFilter,
  applySavedComment,
} = useFeedbackDiscussion(props.postPublicId)
const composer = ref<InstanceType<typeof FeedbackCommentComposer> | null>(null)
const heading = ref<HTMLHeadingElement | null>(null)
const items = ref<HTMLDivElement | null>(null)

watch([target, targetResponse, loaded, error], async () => {
  if (!loaded.value && !error.value) return
  await nextTick()
  const id = targetResponse.value
    ? `response-${targetResponse.value.publicId}`
    : target.value
      ? `comment-${target.value.publicId}`
      : null
  if (id) {
    document.getElementById(id)?.scrollIntoView({ block: 'center' })
  }
})

async function loadMore() {
  const previousCount = entries.value.length
  const focusedElement = document.activeElement
  await loadComments(true)
  await nextTick()
  if (
    !error.value &&
    (document.activeElement === focusedElement || document.activeElement === document.body)
  ) {
    // A linked entry can sit outside the page, so resolve the appended entry's visible position.
    const nextEntry = entries.value[previousCount]
    const index = nextEntry ? visibleEntries.value.indexOf(nextEntry) : -1
    const firstNewItem = items.value?.children.item(index)
    if (firstNewItem instanceof HTMLElement) {
      firstNewItem.focus()
    }
  }
}

async function refreshEditedComment(comment: FeedbackComment) {
  const focusedElement = document.activeElement
  applySavedComment(comment)
  await nextTick()
  if (focusedElement && !focusedElement.isConnected && document.activeElement === document.body) {
    heading.value?.focus()
  }
}

async function focusComposer() {
  await selectFilter(participation.value?.isPostAuthor ? 'discussion' : undefined)
  await nextTick()
  if (participation.value?.ownOpinion && !participation.value.isPostAuthor) {
    ownOpinionHeading.value?.focus()
  } else {
    composer.value?.focus()
  }
}
const ownOpinionHeading = ref<HTMLHeadingElement | null>(null)
const opinions = computed(() => filter.value !== 'discussion' && filter.value !== 'team')
const ownOutside = computed(
  () =>
    opinions.value &&
    participation.value?.ownOpinion &&
    !visibleEntries.value.some(
      (entry) =>
        entry.kind === 'comment' && entry.comment.id === participation.value?.ownOpinion?.id,
    ),
)

defineExpose({ refresh: retryComments, focusComposer })
</script>
<template>
  <section class="participation" aria-labelledby="comments-heading">
    <h2 id="comments-heading" ref="heading" tabindex="-1">Community feedback</h2>
    <nav class="participation-views" aria-label="Participation views">
      <Button variant="tab" :aria-pressed="opinions" @click="selectFilter()">Opinions</Button>
      <Button
        variant="tab"
        :aria-pressed="filter === 'discussion'"
        @click="selectFilter('discussion')"
      >
        Discussion
      </Button>
      <Button variant="tab" :aria-pressed="filter === 'team'" @click="selectFilter('team')">
        Official responses
      </Button>
    </nav>
    <nav v-if="opinions" class="discussion-filters" aria-label="Filter opinions">
      <Button variant="tab" type="button" :aria-pressed="!filter" @click="selectFilter()">
        All opinions
      </Button>
      <Button
        variant="tab"
        v-for="kind in contributionTypes"
        :key="kind"
        type="button"
        :aria-pressed="filter === kind"
        @click="selectFilter(kind)"
      >
        {{ contributionFilterLabels[kind] }}
      </Button>
    </nav>
    <p class="field-help">
      {{
        opinions
          ? 'One opinion per person. Share your experience or perspective; use Discussion for questions and exchanges.'
          : filter === 'discussion'
            ? 'Ask questions and exchange ideas here, including with the feedback author.'
            : 'Official responses from the team, oldest first.'
      }}
    </p>
    <section v-if="ownOutside && participation?.ownOpinion" aria-labelledby="own-opinion-heading">
      <h3 id="own-opinion-heading" ref="ownOpinionHeading" tabindex="-1">Your opinion</h3>
      <FeedbackContributionItem
        :comment="participation.ownOpinion"
        :owner="owner"
        :linked="false"
        :outside="false"
        :outside-filter="false"
        @saved="refreshEditedComment"
      />
    </section>
    <p v-else-if="opinions && participation?.ownOpinion" ref="ownOpinionHeading" tabindex="-1">
      Your opinion is saved below. You can edit it.
    </p>
    <p v-if="opinions && participation?.isPostAuthor" class="field-help">
      This is your feedback. You can edit the proposal or join Discussion; opinions are for other
      members.
    </p>
    <p v-if="error || targetError" role="alert">
      {{ error || targetError }}
      <Button type="button" @click="retryComments">Retry comments</Button>
    </p>
    <p v-if="loading" role="status">Loading comments…</p>
    <p v-else-if="loaded && !entries.length" role="status">
      {{
        filter === 'discussion'
          ? 'No discussion yet.'
          : filter === 'team'
            ? 'No official responses yet.'
            : 'No opinions match this filter yet.'
      }}
    </p>
    <div ref="items">
      <template
        v-for="entry in visibleEntries"
        :key="entry.kind === 'comment' ? entry.comment.id : entry.response.id"
      >
        <FeedbackOfficialResponse
          tabindex="-1"
          v-if="entry.kind === 'response'"
          :response="entry.response"
          :linked="route.query.response === entry.response.publicId"
          :outside="
            !entries.some(
              (item) => item.kind === 'response' && item.response.id === entry.response.id,
            )
          "
        >
          <template #link="{ href }"><NuxtLink :to="href">Response link</NuxtLink></template>
        </FeedbackOfficialResponse>
        <FeedbackContributionItem
          tabindex="-1"
          v-else
          :comment="entry.comment"
          :owner="owner"
          :linked="route.query.comment === entry.comment.publicId"
          :outside="
            target?.id === entry.comment.id &&
            !comments.some((comment) => comment.id === entry.comment.id)
          "
          :outside-filter="!!filter && entry.comment.type !== filter"
          @saved="refreshEditedComment"
        />
      </template>
    </div>
    <Button v-if="nextCursor" type="button" :busy="loading" :disabled="loading" @click="loadMore">
      {{
        opinions
          ? 'Load more opinions'
          : filter === 'team'
            ? 'Load more responses'
            : 'Load more comments'
      }}
    </Button>
    <FeedbackCommentComposer
      v-if="
        !locked &&
        (filter === 'discussion' ||
          (opinions && participation && (!owner || participation.canOpine)))
      "
      :key="filter === 'discussion' ? 'discussion' : 'opinion'"
      :discussion="filter === 'discussion'"
      ref="composer"
      :post-public-id="postPublicId"
      :owner="owner"
      :refresh="loadComments"
      @created="applyCreatedComment"
    />
  </section>
</template>
<style scoped>
.participation {
  margin-top: 2rem;
}
h2 {
  font-size: 1.5rem;
  margin: 0 0 0.75rem;
}
.participation-views {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem;
  padding: 0.75rem 0;
  border-bottom: 2px solid var(--color-border);
  margin-bottom: 1rem;
}
.discussion-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0 0.9rem;
  border-bottom: 1px solid var(--color-border);
  margin-bottom: 0.75rem;
}
.participation > .field-help {
  font-size: 0.8rem;
  margin-bottom: 0.5rem;
}
</style>
