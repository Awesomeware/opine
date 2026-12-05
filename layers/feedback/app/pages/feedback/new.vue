<script setup lang="ts">
import { nextTick, ref } from 'vue'
import Button from '../../../../ui/app/components/Button.vue'
import FeedbackClassificationForm from '../../posts/components/FeedbackClassificationForm.vue'
import Notice from '../../../../ui/app/components/Notice.vue'
import { useFeedbackSubmission } from '../../posts/composables/useFeedbackSubmission'
import { feedbackIntents } from '../../../shared/posts/classification'
import { postLimits } from '../../../shared/posts/input'

useHead({ title: 'Share feedback · Opine' })
const classificationPending = ref(false)
const { data: community } = useCommunity()
const route = useRoute()
const submission = useFeedbackSubmission()
const {
  session,
  tagData,
  tagsPending,
  tagsError,
  refreshTags,
  form,
  fieldErrors,
  busy,
  message,
  signIn,
  retrySession,
} = submission
const errorSummary = ref<InstanceType<typeof Notice> | null>(null)

async function publish() {
  if (classificationPending.value) return
  const publicId = await submission.publish()
  if (publicId) {
    await navigateTo(`/feedback/${publicId}`)
  } else if (message.value) {
    await nextTick()
    errorSummary.value?.focus()
  }
}
</script>

<template>
  <main id="main-content" tabindex="-1" class="content-column form-column">
    <NuxtLink class="back-link" to="/feedback">← All feedback</NuxtLink>
    <h1>Share feedback</h1>
    <p class="intro">
      Tell us what could work better, what you’d like to see, or what’s already working well. Read
      the
      <NuxtLink
        to="/rules"
        target="_blank"
        rel="noopener"
        aria-label="community rules (opens in a new tab)"
      >
        community rules
      </NuxtLink>
      before posting.
    </p>
    <Notice v-if="message" ref="errorSummary" role="alert" tabindex="-1">{{ message }}</Notice>
    <p v-if="route.query.signIn" role="alert">
      Sign-in was cancelled or could not be completed. You can try again.
    </p>
    <p v-if="session.isPending" role="status">Checking your session…</p>
    <div v-else-if="session.error" class="panel empty-state">
      <h2>Unable to check your session</h2>
      <p>Retry to continue posting.</p>
      <Button type="button" :busy="busy" @click="retrySession">Retry posting session</Button>
    </div>
    <div v-else-if="!session.data" class="panel empty-state">
      <h2>Share feedback for the game</h2>
      <p>Sign in with Discord to share feedback.</p>
      <Button variant="primary" type="button" :busy="busy" @click="signIn">
        Sign in with Discord to post
      </Button>
    </div>
    <form v-else class="panel feedback-form" novalidate @submit.prevent="publish">
      <p class="field-help">
        Topic, intent, title and feedback are required. All other details are optional.
      </p>
      <p v-if="tagsPending" role="status">Loading topics…</p>
      <p v-if="tagsError" role="alert">
        Unable to load topics. Your draft is preserved.
        <Button type="button" @click="refreshTags()">Retry topics</Button>
      </p>
      <FeedbackClassificationForm
        @pending="classificationPending = $event"
        v-model="form.classification"
        :support-url="community?.supportUrl"
        :report-url="community?.reportUrl"
        :topics="tagData?.tags ?? []"
        :disabled="busy || tagsPending || !!tagsError"
        :error="fieldErrors.classification"
      >
        <div class="field">
          <label for="post-title">Title</label>
          <p id="title-help" class="field-help">Give your feedback a clear, specific title.</p>
          <input
            :readonly="busy"
            id="post-title"
            v-model="form.title"
            required
            :maxlength="postLimits.title"
            :aria-invalid="!!fieldErrors.title"
            :aria-describedby="fieldErrors.title ? 'title-help title-error' : 'title-help'"
          />
          <p v-if="fieldErrors.title" id="title-error" class="field-error">
            {{ fieldErrors.title }}
          </p>
        </div>
        <div class="field">
          <label for="post-description">Feedback</label>
          <p id="description-help" class="field-help">
            {{
              feedbackIntents.find((intent) => intent.value === form.classification.intent)
                ?.prompt ?? 'Describe your feedback and why it matters.'
            }}
          </p>
          <textarea
            :readonly="busy"
            id="post-description"
            v-model="form.description"
            required
            rows="8"
            :maxlength="postLimits.description"
            :aria-invalid="!!fieldErrors.description"
            :aria-describedby="
              fieldErrors.description ? 'description-help description-error' : 'description-help'
            "
          />
          <p v-if="fieldErrors.description" id="description-error" class="field-error">
            {{ fieldErrors.description }}
          </p>
        </div>
        <details :open="!!form.desiredImprovement">
          <summary>Suggested improvement (optional)</summary>
          <div class="field">
            <label for="post-improvement">
              Suggested improvement
              <span class="muted">(optional)</span>
            </label>
            <textarea
              :readonly="busy"
              id="post-improvement"
              v-model="form.desiredImprovement"
              rows="4"
              :maxlength="postLimits.desiredImprovement"
              :aria-invalid="!!fieldErrors.desiredImprovement"
              :aria-describedby="fieldErrors.desiredImprovement ? 'improvement-error' : undefined"
            />
            <p v-if="fieldErrors.desiredImprovement" id="improvement-error" class="field-error">
              {{ fieldErrors.desiredImprovement }}
            </p>
          </div>
        </details>
      </FeedbackClassificationForm>
      <div class="form-actions">
        <Button
          type="submit"
          variant="primary"
          :busy="busy"
          :disabled="busy || classificationPending"
        >
          {{ busy ? 'Submitting…' : 'Submit feedback' }}
        </Button>
        <NuxtLink to="/feedback">Back to feedback</NuxtLink>
      </div>
      <p class="field-help">Your feedback and display name will be public.</p>
    </form>
  </main>
</template>
