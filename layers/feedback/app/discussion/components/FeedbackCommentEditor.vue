<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import Notice from '../../../../ui/app/components/Notice.vue'
import Button from '../../../../ui/app/components/Button.vue'
import FeedbackContributionType from './FeedbackContributionType.vue'
import { useCommentEditor } from '../composables/useCommentEditor'
import type { FeedbackComment } from '../../../shared/discussion/contracts'

const props = defineProps<{ owner: string; comment: FeedbackComment }>()
const emit = defineEmits<{ saved: [comment: FeedbackComment]; cancel: [] }>()
const editor = useCommentEditor(props.comment)
const { endpoint, form, busy, saving, message, fieldErrors, expired, signIn } = editor

const bodyInput = ref<HTMLTextAreaElement | null>(null)
const errorSummary = ref<InstanceType<typeof Notice> | null>(null)

onMounted(() => bodyInput.value?.focus())

async function save() {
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
    <p v-if="comment.type !== 'discussion'" class="muted">
      You can edit your opinion 10 minutes after posting or your last edit. Use Discussion for
      ongoing exchanges.
    </p>
    <FeedbackContributionType
      v-if="comment.type !== 'discussion'"
      v-model="form.type"
      :name="`${endpoint}-type`"
      :disabled="busy"
      :error="fieldErrors.type"
    />
    <div class="field">
      <label :for="`${endpoint}-body`">
        {{ comment.type === 'discussion' ? 'Edit comment' : 'Edit opinion' }}
      </label>
      <textarea
        ref="bodyInput"
        :readonly="busy"
        :id="`${endpoint}-body`"
        v-model="form.body"
        :aria-invalid="!!fieldErrors.body"
        :aria-describedby="fieldErrors.body ? `${endpoint}-body-error` : undefined"
        required
        rows="4"
        maxlength="10000"
      />
    </div>
    <p v-if="fieldErrors.body" :id="`${endpoint}-body-error`" class="field-error">
      {{ fieldErrors.body }}
    </p>
    <Notice v-if="fieldErrors.form" role="alert">{{ fieldErrors.form }}</Notice>
    <div class="form-actions">
      <Button type="submit" :busy="busy" :disabled="busy">
        {{ saving ? 'Saving…' : 'Save changes' }}
      </Button>
      <Button type="button" :busy="busy" @click="emit('cancel')">Cancel edit</Button>
    </div>
  </form>
</template>
