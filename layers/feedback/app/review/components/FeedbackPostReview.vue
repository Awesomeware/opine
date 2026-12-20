<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import Button from '../../../../ui/app/components/Button.vue'
import FeedbackReviewLabel from './FeedbackReviewLabel.vue'
import { usePostReview } from '../composables/usePostReview'

const props = defineProps<{ postPublicId: string }>()
const { review, loading, saving, error, message, denied, load, setLabel } = usePostReview(
  props.postPublicId,
)
defineExpose({ refresh: load })
</script>

<template>
  <section aria-label="Internal review" class="internal-review">
    <h2>Internal review</h2>
    <p>Labels are internal and change only when a manager chooses one.</p>
    <FeedbackReviewLabel
      v-if="review"
      :review="review"
      :busy="saving || loading"
      @change="setLabel"
    />
    <p v-if="loading" role="status">Loading internal review…</p>
    <Notice v-if="error" role="alert">{{ error }}</Notice>
    <Button v-if="error && !denied" :disabled="loading || saving" @click="load">
      Reload review
    </Button>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>

<style scoped>
.internal-review {
  margin-top: 1.5rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
}
h2 {
  font: 600 1rem var(--font-body);
  margin: 0;
}
</style>
