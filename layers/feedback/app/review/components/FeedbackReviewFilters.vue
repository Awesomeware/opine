<script setup lang="ts">
import { useId } from 'vue'
import MultiSelectFilter from '../../../../ui/app/components/MultiSelectFilter.vue'
import Button from '../../../../ui/app/components/Button.vue'
import FilterToolbar from '../../../../ui/app/components/FilterToolbar.vue'
import type { FeedbackTag } from '../../../shared/posts/contracts'
import type { ReviewQueue } from '../../../shared/review/private-contracts'

withDefaults(defineProps<{ availableTags: FeedbackTag[]; tagsUnavailable?: boolean }>(), {
  tagsUnavailable: false,
})
const tags = defineModel<string[]>('tags', { required: true })
const queue = defineModel<ReviewQueue>('queue', { required: true })
defineEmits<{ apply: [] }>()
const id = useId()
</script>

<template>
  <FilterToolbar aria-label="Review queue filters" @submit="$emit('apply')">
    <MultiSelectFilter
      v-model="tags"
      class="field"
      label="Tags"
      empty-label="All tags"
      clear-label="Clear tags"
      help="Matches any selected tag"
      :options="availableTags.map((tag) => ({ value: tag.name.toLowerCase(), label: tag.name }))"
      :disabled="tagsUnavailable"
    />
    <div class="field">
      <label :for="`${id}-queue`">Queue</label>
      <select :id="`${id}-queue`" v-model="queue" :aria-describedby="`${id}-help`">
        <option value="awaiting_review">Awaiting review</option>
        <option value="reviewed">Reviewed</option>
        <option value="needs_follow_up">Needs follow-up</option>
        <option value="all">All feedback</option>
      </select>
    </div>
    <template #actions>
      <Button type="submit">Apply queue filters</Button>
    </template>
    <template #help>
      <p :id="`${id}-help`" class="field-help">
        Private to community managers. Follow-up means new member comments since the last review.
      </p>
    </template>
  </FilterToolbar>
</template>
