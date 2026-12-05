<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import Notice from '../../../../ui/app/components/Notice.vue'
import Button from '../../../../ui/app/components/Button.vue'
import FeedbackClassificationForm from './FeedbackClassificationForm.vue'
import { usePostEditor } from '../composables/usePostEditor'
import type { FeedbackPost } from '../../../shared/posts/contracts'
import { feedbackIntents } from '../../../shared/posts/classification'
import { postLimits } from '../../../shared/posts/input'

const classificationPending = ref(false)
const { data: community } = useCommunity()
const props = defineProps<{ owner: string; post: FeedbackPost }>()
const emit = defineEmits<{ saved: [post: FeedbackPost]; cancel: [] }>()
const editor = usePostEditor(props.owner, props.post)
const {
  endpoint,
  form,
  busy,
  saving,
  message,
  fieldErrors,
  expired,
  signIn,
  baselineTags,
  availableTags,
  tagsPending,
  tagsError,
  refreshTags,
} = editor

const titleInput = ref<HTMLInputElement | null>(null)
const errorSummary = ref<InstanceType<typeof Notice> | null>(null)

onMounted(() => titleInput.value?.focus())

async function save() {
  if (classificationPending.value) return
  const saved = await editor.save()
  if (saved) {
    emit('saved', saved)
  } else if (message.value) {
    await nextTick()
    errorSummary.value?.focus()
  }
}
</script>
<template>
  <form class="panel feedback-form" novalidate @submit.prevent="save">
    <Button v-if="expired" type="button" @click="signIn">Sign in again</Button>
    <Notice v-if="message" ref="errorSummary" role="alert" tabindex="-1">{{ message }}</Notice>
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
      :topics="availableTags"
      :disabled="busy || tagsPending || !!tagsError"
      :error="fieldErrors.classification"
      :retained-topics="baselineTags.map((tag) => tag.id)"
      :original-primary="post.classification.primaryTopicId"
      :original-template-key="post.classification.templateKey"
      :original-template-version="post.classification.templateVersion"
    >
      <div class="field">
        <label :for="`${endpoint}-title`">Title</label>
        <input
          ref="titleInput"
          :readonly="busy"
          :id="`${endpoint}-title`"
          v-model="form.title"
          :aria-invalid="!!fieldErrors.title"
          :aria-describedby="fieldErrors.title ? `${endpoint}-title-error` : undefined"
          required
          :maxlength="postLimits.title"
        />
      </div>
      <div class="field">
        <label :for="`${endpoint}-description`">Feedback</label>
        <p class="field-help">
          {{
            feedbackIntents.find((intent) => intent.value === form.classification.intent)?.prompt
          }}
        </p>
        <textarea
          :readonly="busy"
          :id="`${endpoint}-description`"
          v-model="form.description"
          :aria-invalid="!!fieldErrors.description"
          :aria-describedby="fieldErrors.description ? `${endpoint}-description-error` : undefined"
          required
          rows="6"
          :maxlength="postLimits.description"
        />
      </div>
      <details :open="!!form.desiredImprovement">
        <summary>Suggested improvement (optional)</summary>
        <div class="field">
          <label :for="`${endpoint}-improvement`">Suggested improvement (optional)</label>
          <textarea
            :readonly="busy"
            :id="`${endpoint}-improvement`"
            v-model="form.desiredImprovement"
            :aria-invalid="!!fieldErrors.desiredImprovement"
            :aria-describedby="
              fieldErrors.desiredImprovement ? `${endpoint}-desiredImprovement-error` : undefined
            "
            rows="3"
            :maxlength="postLimits.desiredImprovement"
          />
        </div>
      </details>
    </FeedbackClassificationForm>
    <p
      v-for="field in ['title', 'description', 'desiredImprovement', 'form']"
      :id="`${endpoint}-${field}-error`"
      :key="field"
      v-show="fieldErrors[field]"
      class="field-error"
    >
      {{ fieldErrors[field] }}
    </p>
    <div class="form-actions">
      <Button type="submit" :busy="busy" :disabled="busy || classificationPending">
        {{ saving ? 'Saving…' : 'Save changes' }}
      </Button>
      <Button type="button" :busy="busy" @click="emit('cancel')">Cancel edit</Button>
    </div>
  </form>
</template>
