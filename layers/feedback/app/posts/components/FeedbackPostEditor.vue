<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import Notice from '../../../../ui/app/components/Notice.vue'
import Button from '../../../../ui/app/components/Button.vue'
import FeedbackTagPicker from './FeedbackTagPicker.vue'
import { usePostEditor } from '../composables/usePostEditor'
import type { FeedbackPost } from '../../../shared/posts/contracts'
import { postLimits } from '../../../shared/posts/input'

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
  clearTags,
} = editor

const titleInput = ref<HTMLInputElement | null>(null)
const errorSummary = ref<InstanceType<typeof Notice> | null>(null)

onMounted(() => titleInput.value?.focus())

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
    <div>
      <p v-if="tagsPending" role="status">Loading tags…</p>
      <p v-else-if="tagsError" role="alert">
        Unable to load tags. Existing selections are preserved.
        <Button type="button" @click="refreshTags()">Retry tags</Button>
        <Button v-if="form.tagIds.length" type="button" :disabled="busy" @click="clearTags">
          Clear selected tags
        </Button>
      </p>
      <FeedbackTagPicker
        v-else
        v-model="form.tagIds"
        :tags="availableTags"
        :retained-ids="baselineTags.map((tag) => tag.id)"
        :name="`${endpoint}-tags`"
        :disabled="busy"
        :error="fieldErrors.tagIds"
      />
      <p v-if="(tagsPending || tagsError) && fieldErrors.tagIds" class="field-error">
        {{ fieldErrors.tagIds }}
      </p>
    </div>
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
      <Button type="submit" :busy="busy" :disabled="busy">
        {{ saving ? 'Saving…' : 'Save changes' }}
      </Button>
      <Button type="button" :busy="busy" @click="emit('cancel')">Cancel edit</Button>
    </div>
  </form>
</template>
