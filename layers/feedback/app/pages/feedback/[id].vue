<script setup lang="ts">
import { NuxtLink } from '#components'
import Notice from '../../../../ui/app/components/Notice.vue'
import FeedbackDiscussion from '../../discussion/components/FeedbackDiscussion.vue'
import FeedbackOutcome from '../../review/components/FeedbackOutcome.vue'
import FeedbackOfficialResponses from '../../review/components/FeedbackOfficialResponses.vue'
import FeedbackReactions from '../../discussion/components/FeedbackReactions.vue'
import FeedbackClassification from '../../posts/components/FeedbackClassification.vue'
import FeedbackText from '../../components/FeedbackText.vue'
import { computed, nextTick, ref, watch } from 'vue'
import Button from '../../../../ui/app/components/Button.vue'
import FeedbackPostEditor from '../../posts/components/FeedbackPostEditor.vue'
import { authClient } from '../../../../auth/app/auth-client'
import type { PostLockResult, OfficialResponse } from '../../../shared/review/contracts'
import type { ModerationResult } from '../../../shared/review/moderation-contracts'
import type { FeedbackPost } from '../../../shared/posts/contracts'

import { useFeedbackNavigation } from '../../composables/useFeedbackNavigation'

import { useParticipationRestriction } from '../../review/composables/useParticipationRestriction'

const { restriction, explanation } = useParticipationRestriction()
const { manager } = useFeedbackNavigation()
const route = useRoute()
const session = authClient.useSession()
const owner = computed(() => session.value.data?.user.id ?? null)

const editing = ref(false)
const editButton = ref<InstanceType<typeof Button> | null>(null)
// Lock changes remount the overview to clear forms; return to the replacement control.
const focusModeration = ref(false)
const responsesSettled = ref(false)
const officialResponses = ref<InstanceType<typeof FeedbackOfficialResponses> | null>(null)
const discussion = ref<{ refresh: () => Promise<void>; focusComposer: () => void } | null>(null)

watch(owner, () => {
  editing.value = false
  data.value = undefined
  refresh()
})

const { data, pending, error, refresh } = useFetch<{ post: FeedbackPost }>(
  () => `/api/feedback/posts/${encodeURIComponent(String(route.params.id))}`,
)
const post = computed(() => (error.value?.statusCode === 404 ? undefined : data.value?.post))
useHead(() => ({ title: post.value ? `${post.value.title} · Opine` : 'Feedback · Opine' }))

const shareMessage = ref('')

function refreshModerated(result: ModerationResult) {
  // Ban cleanup may archive this proposal or its responses. Clear all retained child reads first.
  if (result.hidden.posts || result.hidden.responses) data.value = undefined
  void refresh()
}

function refreshPublished(response?: OfficialResponse) {
  officialResponses.value?.refresh(response)
  refresh()
}

function updateLock(result: PostLockResult) {
  focusModeration.value = true
  if (data.value) {
    data.value = { post: { ...data.value.post, ...result } }
  }
  editing.value = false
}

async function closeEditor() {
  editing.value = false
  await nextTick()
  editButton.value?.focus()
}

function finishEditing(saved: FeedbackPost) {
  data.value = { post: saved }
  void closeEditor()
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(
      new URL(`/feedback/${post.value?.publicId}`, window.location.origin).href,
    )
    shareMessage.value = 'Link copied.'
  } catch {
    shareMessage.value = 'Unable to copy. You can copy this page’s address from your browser.'
  }
}
</script>

<template>
  <main id="main-content" tabindex="-1" class="content-column detail-column">
    <NuxtLink class="back-link" to="/feedback">← All feedback</NuxtLink>
    <p v-if="pending && !post" role="status">Loading feedback…</p>
    <Notice v-else-if="error && !post" as="div" role="alert">
      <template v-if="error.statusCode === 404">
        <h1>Feedback not found</h1>
        <p>This feedback is not available. Browse other feedback from the community.</p>
      </template>
      <template v-else>
        <h1>Unable to load feedback</h1>
        <p>Please try again.</p>
        <Button type="button" @click="refresh()">Retry</Button>
      </template>
    </Notice>
    <p v-if="explanation" role="status">{{ explanation }}</p>
    <FeedbackOutcome
      v-if="post"
      :key="`outcome.${post.id}.${owner}.${post.lockedAt}`"
      :locked-at="post.lockedAt"
      :focus-moderation="focusModeration"
      @moderation-focused="focusModeration = false"
      :post-public-id="post.publicId"
      :owner="owner"
      @published="refreshPublished"
      @locked="updateLock"
      @archived="navigateTo('/feedback')"
    >
      <template #proposal>
        <article class="proposal-article">
          <h1>{{ post.title }}</h1>
          <p v-if="post.lockedAt" role="status">Locked · Contributions and changes are paused.</p>
          <FeedbackClassification
            :classification="post.classification"
            :link-component="NuxtLink"
            :topic-href="`/feedback?topics=${encodeURIComponent(post.classification.topicId)}`"
            :intent-href="`/feedback?intents=${encodeURIComponent(post.classification.intent)}`"
          />
          <p class="byline">
            <strong>{{ post.author.name }}</strong>
            <span aria-hidden="true">·</span>
            <time :datetime="post.createdAt">
              {{ new Date(post.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' }) }}
            </time>
            <span v-if="post.editedAt" :title="new Date(post.editedAt).toLocaleString()">
              · Edited
            </span>
          </p>
          <FeedbackPostEditor
            v-if="editing && owner && !post.lockedAt"
            :key="owner"
            :owner="owner"
            :post="post"
            @saved="finishEditing"
            @cancel="closeEditor"
          />
          <div v-else class="prose">
            <FeedbackText :text="post.description" />
          </div>
          <FeedbackReactions
            :locked="!!post.lockedAt || !!restriction"
            :post-public-id="post.publicId"
            :owner="owner"
            @contribute="discussion?.focusComposer()"
          >
            <Button variant="quiet" @click="copyLink">
              <Icon name="link" />
              Copy link
            </Button>
            <Button
              ref="editButton"
              v-if="post.canEdit && owner && !editing && !restriction"
              variant="quiet"
              @click="editing = true"
            >
              Edit feedback
            </Button>
          </FeedbackReactions>
          <p v-if="shareMessage" role="status" class="share-message">{{ shareMessage }}</p>
        </article>
      </template>
    </FeedbackOutcome>
    <FeedbackOfficialResponses
      ref="officialResponses"
      @settled="responsesSettled = $event"
      v-if="post"
      :key="`responses.${post.id}.${owner}.${post.lockedAt}`"
      :post-public-id="post.publicId"
    />
    <FeedbackDiscussion
      ref="discussion"
      @moderated="refreshModerated"
      :manager="manager"
      :restricted="!!restriction"
      :responses-settled="responsesSettled"
      v-if="post"
      :key="`${post.id}.${owner}.${post.lockedAt}`"
      :locked="!!post.lockedAt"
      :post-public-id="post.publicId"
      :owner="owner"
    />
  </main>
</template>

<style scoped>
.detail-column {
  max-width: 1120px;
  padding-top: 1.5rem;
}
.back-link {
  display: inline-block;
  font-size: 0.8rem;
  color: var(--color-text-muted);
  margin-bottom: 1.25rem;
}
h1 {
  font-size: clamp(1.9rem, 3.4vw, 2.6rem);
  line-height: 1.12;
  margin: 0.5rem 0 0.75rem;
  max-width: 26ch;
}
.byline {
  display: flex;
  flex-wrap: wrap;
  gap: 0 0.35em;
  font-size: 0.8rem;
  color: var(--color-text-muted);
  margin: 0 0 1rem;
}
.byline strong {
  color: var(--color-text);
  font-weight: var(--font-weight-semibold);
}
.prose {
  font-size: 1rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.prose h2 {
  font: 600 1rem var(--font-body);
  margin: 1.25rem 0 0.5rem;
}
.share-message {
  font-size: 0.8rem;
  margin: 0.5rem 0 0;
}
</style>
