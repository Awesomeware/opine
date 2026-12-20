<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import { ref } from 'vue'
import type { PostLockResult, OfficialResponse } from '../../../shared/review/contracts'
import FeedbackModeration from './FeedbackModeration.vue'
import FeedbackPostReview from './FeedbackPostReview.vue'
import { useOfficialPublication } from '../composables/useOfficialPublication'
import { useFeedbackFollowing } from '../../subscriptions/composables/useFeedbackFollowing'

const props = defineProps<{
  postPublicId: string
  owner: string | null
  lockedAt: string | null
  focusModeration?: boolean
}>()
const emit = defineEmits<{
  published: [response?: OfficialResponse]
  locked: [result: PostLockResult]
  archived: []
  moderationFocused: []
}>()

const reviewPanel = ref<InstanceType<typeof FeedbackPostReview> | null>(null)
const { outcome, error, busy, message, bodyError, form, load, publish, confirmFollowing } =
  useOfficialPublication(props, (response) => {
    emit('published', response)
    void reviewPanel.value?.refresh()
  })
const {
  busy: followBusy,
  uncertain: followUncertain,
  message: followMessage,
  follow,
  reconcile,
} = useFeedbackFollowing(props, load, confirmFollowing)

const responseInput = ref<HTMLTextAreaElement | null>(null)

async function publishResponse() {
  await publish()
  if (bodyError.value) {
    responseInput.value?.focus()
  }
}
</script>
<template>
  <section aria-label="Feedback overview" class="overview">
    <div class="overview-top">
      <div class="proposal"><slot name="proposal" /></div>
      <aside aria-label="Official updates and following" class="updates-summary">
        <Notice v-if="error" role="alert">
          {{ error }}
          <Button variant="quiet" @click="load">Retry outcome</Button>
        </Notice>
        <template v-if="outcome">
          <h2>Official updates</h2>
          <p>
            {{
              outcome.latestResponse
                ? 'The team has posted an official response.'
                : 'No official response yet.'
            }}
          </p>
          <Button
            v-if="owner"
            variant="primary"
            :busy="followBusy"
            :disabled="followBusy || followUncertain"
            @click="follow({ following: !outcome.following })"
          >
            {{ outcome.following ? 'Unfollow updates' : 'Follow updates' }}
          </Button>
          <p class="follow-help">
            {{
              owner
                ? 'Get notified when the team publishes an official response.'
                : 'Sign in to follow official updates.'
            }}
          </p>
          <Notice v-if="followMessage" role="alert">{{ followMessage }}</Notice>
          <Button v-if="followUncertain" :busy="followBusy" @click="reconcile">
            Reload follow state
          </Button>
        </template>
        <p v-else-if="!error" role="status">Loading updates…</p>
      </aside>
    </div>
    <Notice v-if="message" role="alert">{{ message }}</Notice>
    <template v-if="outcome">
      <FeedbackPostReview
        ref="reviewPanel"
        v-if="owner && outcome.canModerate"
        :key="`${owner}.${postPublicId}`"
        :post-public-id="postPublicId"
      />
      <FeedbackModeration
        v-if="owner && outcome.canModerate"
        :post-public-id="postPublicId"
        :locked-at="lockedAt"
        :autofocus="focusModeration"
        @focused="emit('moderationFocused')"
        @locked="emit('locked', $event)"
        @archived="emit('archived')"
      />
      <div v-if="owner && outcome.canRespond" class="management-tools">
        <details class="response-composer">
          <summary>
            <span>Publish an official response</span>
          </summary>
          <form
            class="response-form"
            aria-label="Publish official response"
            novalidate
            @submit.prevent="publishResponse"
          >
            <p>This is a public official response. Corrections require a new response.</p>
            <div class="field">
              <label for="official-response-body">Official response</label>
              <textarea
                id="official-response-body"
                ref="responseInput"
                :aria-invalid="!!bodyError"
                :aria-describedby="bodyError ? 'official-response-error' : undefined"
                v-model="form.body"
                :readonly="busy"
                rows="5"
                maxlength="10000"
                required
              />
            </div>
            <p v-if="bodyError" id="official-response-error" class="field-error" role="alert">
              {{ bodyError }}
            </p>
            <Button variant="primary" type="submit" :busy="busy" :disabled="busy">
              {{ busy ? 'Publishing…' : 'Publish official response' }}
            </Button>
          </form>
        </details>
      </div>
    </template>
  </section>
</template>
<style scoped>
.overview-top {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 220px;
  gap: 2rem;
  align-items: start;
}
.proposal {
  min-width: 0;
}
.updates-summary {
  border-left: 1px solid var(--color-border);
  padding-left: 1.5rem;
  font-size: 0.85rem;
  min-width: 0;
}
.updates-summary h2 {
  font-family: var(--font-body);
  font-size: 0.8rem;
  font-weight: 400;
  color: var(--color-text-muted);
  margin: 0 0 0.4rem;
}

.updates-summary > button {
  margin-top: 0.75rem;
}
.follow-help {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  margin-top: 0.5rem;
}
.management-tools {
  border-top: 1px solid var(--color-border);
  border-bottom: 1px solid var(--color-border);
  margin-top: 1rem;
}
.response-composer {
  padding: 0.75rem 0;
}
summary {
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 600;
}
.response-form {
  display: grid;
  gap: 1rem;
  padding: 1.25rem 0;
}
.response-form > button {
  justify-self: start;
}
.response-form > p {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}
@media (max-width: 760px) {
  .overview-top {
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
  }
  .updates-summary {
    border-left: 0;
    border-top: 1px solid var(--color-border);
    padding: 1rem 0 0;
  }
}
</style>
