<script setup lang="ts">
import { useId } from 'vue'
import MultiSelectFilter from '../../../../ui/app/components/MultiSelectFilter.vue'
import Button from '../../../../ui/app/components/Button.vue'
import FilterToolbar from '../../../../ui/app/components/FilterToolbar.vue'
import type { FeedbackTag } from '../../../shared/posts/contracts'
import { postStatuses, statusLabels, type PostStatus } from '../../../shared/status'

withDefaults(defineProps<{ availableTags: FeedbackTag[]; tagsUnavailable?: boolean }>(), {
  tagsUnavailable: false,
})
const tags = defineModel<string[]>('tags', { required: true })
const status = defineModel<PostStatus | 'all'>('status', { required: true })
const followUp = defineModel<boolean>('followUp', { required: true })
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
      <label :for="`${id}-status`">Status</label>
      <select :id="`${id}-status`" v-model="status">
        <option value="all">All statuses</option>
        <option v-for="value in postStatuses" :key="value" :value="value">
          {{ statusLabels[value] }}
        </option>
      </select>
    </div>
    <template #actions>
      <label class="follow-up">
        <input v-model="followUp" type="checkbox" :aria-describedby="`${id}-help`" />
        Needs follow-up
      </label>
      <Button type="submit">Apply queue filters</Button>
    </template>
    <template #help>
      <p :id="`${id}-help`" class="field-help">
        Follow-up means member comments after the latest official response. Choose All statuses to
        include every stage.
      </p>
    </template>
  </FilterToolbar>
</template>

<style scoped>
.follow-up {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 46px;
  font-size: 0.9rem;
  cursor: pointer;
}
.follow-up input {
  flex-shrink: 0;
}
</style>
