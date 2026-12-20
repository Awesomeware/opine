<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import type { PostLockResult } from '../../../shared/review/contracts'
import { onMounted, ref, useId } from 'vue'
import Button from '../../../../ui/app/components/Button.vue'
import { usePostModeration } from '../composables/usePostModeration'

const props = defineProps<{ postPublicId: string; lockedAt: string | null; autofocus?: boolean }>()
const emit = defineEmits<{ locked: [result: PostLockResult]; archived: []; focused: [] }>()
const note = ref('')
const noteId = useId()
const lockButton = ref<InstanceType<typeof Button> | null>(null)

const { busy, error, setLocked, archive } = usePostModeration(
  props.postPublicId,
  (result) => emit('locked', result),
  () => emit('archived'),
)

onMounted(() => {
  if (props.autofocus) {
    lockButton.value?.focus()
    emit('focused')
  }
})
</script>

<template>
  <section class="moderation" aria-label="Moderation">
    <h2>Moderation</h2>
    <p>
      {{
        lockedAt
          ? 'Unlock to allow contributions and changes.'
          : 'Lock to pause contributions and changes.'
      }}
    </p>
    <label :for="noteId">Private moderator note (optional)</label>
    <textarea :id="noteId" v-model="note" maxlength="2000" rows="2" :disabled="busy" />
    <div class="actions">
      <Button ref="lockButton" :disabled="busy" @click="setLocked(!lockedAt, note || undefined)">
        {{ lockedAt ? 'Unlock feedback' : 'Lock feedback' }}
      </Button>
      <Button :disabled="busy" @click="archive(note || undefined)">Delete feedback</Button>
    </div>
    <p class="field-help">Deleted feedback stays archived for moderator inspection.</p>
    <Notice v-if="error" role="alert">{{ error }}</Notice>
  </section>
</template>

<style scoped>
.moderation {
  border-top: 1px solid var(--color-border);
  margin-top: 1rem;
  padding-top: 1rem;
  font-size: 0.85rem;
}
h2 {
  font: 600 1rem var(--font-body);
  margin: 0;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.confirmation {
  margin-top: 1rem;
}
</style>
