<script setup lang="ts">
import { useId } from 'vue'
import FeedbackDiscoveryFilters from '../../posts/components/FeedbackDiscoveryFilters.vue'
import Button from '../../../../ui/app/components/Button.vue'
import FilterToolbar from '../../../../ui/app/components/FilterToolbar.vue'
import type { FeedbackTag } from '../../../shared/posts/contracts'
import type { ReviewQueue, ReviewSort } from '../../../shared/review/private-contracts'

withDefaults(defineProps<{ availableTags: FeedbackTag[]; tagsUnavailable?: boolean }>(), {
  tagsUnavailable: false,
})
const topics = defineModel<string[]>('topics', { required: true })
const intents = defineModel<string[]>('intents', { required: true })
const search = defineModel<string>('search', { required: true })
const queue = defineModel<ReviewQueue>('queue', { required: true })
const sort = defineModel<ReviewSort>('sort', { required: true })
defineEmits<{ apply: [] }>()
const id = useId()
</script>

<template>
  <FilterToolbar aria-label="Review queue filters" @submit="$emit('apply')">
    <FeedbackDiscoveryFilters
      v-model:topics="topics"
      v-model:intents="intents"
      v-model:search="search"
      :available-topics="availableTags"
      :unavailable="tagsUnavailable"
    />
    <div class="field">
      <label :for="`${id}-queue`">Queue</label>
      <select :id="`${id}-queue`" v-model="queue">
        <option value="all">All feedback</option>
        <option value="unlabelled">Unlabelled</option>
        <option value="needs_action">Needs action</option>
        <option value="resolved">Resolved</option>
      </select>
    </div>
    <div class="field">
      <label :for="`${id}-sort`">Sort</label>
      <select :id="`${id}-sort`" v-model="sort" :aria-describedby="`${id}-help`">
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
        Most comments counts member comments since the latest official response.
      </p>
    </template>
  </FilterToolbar>
</template>
