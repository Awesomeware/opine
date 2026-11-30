<script setup lang="ts">
import { useId } from 'vue'
import Button from '../../../../ui/app/components/Button.vue'
import FilterToolbar from '../../../../ui/app/components/FilterToolbar.vue'
import type { FeedbackTag } from '../../../shared/posts/contracts'
import { postStatuses, statusLabels, type PostStatus } from '../../../shared/status'

withDefaults(defineProps<{ tags: FeedbackTag[]; tagsUnavailable?: boolean }>(), {
  tagsUnavailable: false,
})
const tagId = defineModel<string>('tagId', { required: true })
const status = defineModel<PostStatus | 'all'>('status', { required: true })
const followUp = defineModel<boolean>('followUp', { required: true })
defineEmits<{ apply: [] }>()
const id = useId()
</script>

<template>
  <FilterToolbar aria-label="Review queue filters" @submit="$emit('apply')">
    <div class="field">
      <label :for="`${id}-tag`">Tag</label>
      <select :id="`${id}-tag`" v-model="tagId" :disabled="tagsUnavailable">
        <option value="">All tags</option>
        <option v-for="tag in tags" :key="tag.id" :value="tag.id">{{ tag.name }}</option>
      </select>
    </div>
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
