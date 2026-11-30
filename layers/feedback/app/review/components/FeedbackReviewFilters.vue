<script setup lang="ts">
import { useId } from 'vue'
import MultiSelectFilter from '../../../../ui/app/components/MultiSelectFilter.vue'
import Button from '../../../../ui/app/components/Button.vue'
import FilterToolbar from '../../../../ui/app/components/FilterToolbar.vue'
import type { FeedbackTag } from '../../../shared/posts/contracts'
import type { ReviewQueue, ReviewSort } from '../../../shared/review/private-contracts'

withDefaults(defineProps<{ availableTags: FeedbackTag[]; tagsUnavailable?: boolean }>(), {
  tagsUnavailable: false,
})
const tags = defineModel<string[]>('tags', { required: true })
const queue = defineModel<ReviewQueue>('queue', { required: true })
const sort = defineModel<ReviewSort>('sort', { required: true })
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
        <option value="all">All feedback</option>
        <option value="unlabelled">Unlabelled</option>
        <option value="needs_action">Needs action</option>
        <option value="resolved">Resolved</option>
      </select>
    </div>
    <div class="field">
      <label :for="`${id}-sort`">Sort</label>
      <select :id="`${id}-sort`" v-model="sort">
        <option value="oldest">Oldest first</option>
        <option value="newest_activity">Newest activity</option>
        <option value="most_comments">Most comments</option>
      </select>
    </div>
    <template #actions>
      <Button type="submit">Apply queue filters</Button>
    </template>
    <template #help>
      <p :id="`${id}-help`" class="field-help">
        Labels are private to community managers. New comments do not change labels.
      </p>
    </template>
  </FilterToolbar>
</template>
