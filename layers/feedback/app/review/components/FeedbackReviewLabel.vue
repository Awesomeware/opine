<script setup lang="ts">
import { useId } from 'vue'
import type { FeedbackReview, ReviewLabel } from '../../../shared/review/private-contracts'

const props = defineProps<{ review: FeedbackReview; busy?: boolean }>()
const emit = defineEmits<{ change: [label: ReviewLabel | null] }>()
const id = useId()

function change(event: Event) {
  const select = event.target as HTMLSelectElement
  const label = select.value === 'needs_action' || select.value === 'resolved' ? select.value : null
  // Keep the confirmed value visible until the server accepts the selected label.
  select.value = props.review.label ?? ''
  emit('change', label)
}
</script>

<template>
  <div class="review-label">
    <div class="field">
      <label :for="`${id}-label`">Internal label</label>
      <select :id="`${id}-label`" :value="review.label ?? ''" :disabled="busy" @change="change">
        <option value="">Unlabelled</option>
        <option value="needs_action">Needs action</option>
        <option value="resolved">Resolved</option>
      </select>
    </div>
    <p class="activity">
      {{
        review.commentsSinceResponse === null
          ? 'No response'
          : `${review.commentsSinceResponse} member ${review.commentsSinceResponse === 1 ? 'comment' : 'comments'} since last official response`
      }}
    </p>
  </div>
</template>

<style scoped>
.review-label {
  display: grid;
  gap: 0.5rem;
  width: 18rem;
  max-width: 100%;
}
.field {
  display: grid;
  gap: 0.35rem;
}
.field label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.activity {
  color: var(--color-text-muted);
  margin: 0.5rem 0;
  font-size: 0.85rem;
}
</style>
