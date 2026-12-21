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
const { endpoint, form, busy, saving, message, fieldErrors, expired, signIn } = editor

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
    <FeedbackClassificationForm
      @pending="classificationPending = $event"
      v-model="form.classification"
      :support-url="community?.supportUrl"
      :report-url="community?.reportUrl"
      :disabled="busy"
      :error="fieldErrors.classification"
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
    </FeedbackClassificationForm>
    <p
      v-for="field in ['title', 'description', 'form']"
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
