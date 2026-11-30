<script setup lang="ts">
import Button from '../../../../ui/app/components/Button.vue'
import Badge from '../../../../ui/app/components/Badge.vue'
import type { FeedbackReview } from '../../../shared/review/private-contracts'

defineProps<{ review: FeedbackReview; busy?: boolean }>()
defineEmits<{ review: [reviewed: boolean] }>()
</script>

<template>
  <div class="review-progress">
    <h2>
      Internal review
      <Badge>Managers only</Badge>
    </h2>
    <p>
      {{
        review.needsFollowUp
          ? 'Needs follow-up'
          : review.reviewedAt
            ? 'Reviewed'
            : 'Awaiting review'
      }}
    </p>
    <p class="help">
      This progress is private. Reading or publishing a response does not mark the review handled.
    </p>
    <div class="actions">
      <Button
        v-if="!review.reviewedAt || review.needsFollowUp"
        :disabled="busy"
        :busy="busy"
        @click="$emit('review', true)"
      >
        {{ review.needsFollowUp ? 'Mark follow-up handled' : 'Mark reviewed' }}
      </Button>
      <Button
        v-if="review.reviewedAt"
        variant="quiet"
        :disabled="busy"
        @click="$emit('review', false)"
      >
        Return to awaiting review
      </Button>
    </div>
  </div>
</template>

<style scoped>
h2 {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin: 0;
  font: 600 1rem var(--font-body);
}
.help {
  color: var(--color-text-muted);
  font-size: 0.85rem;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
</style>
