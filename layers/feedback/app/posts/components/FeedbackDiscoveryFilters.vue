<script setup lang="ts">
import { useId } from 'vue'
import MultiSelectFilter from '../../../../ui/app/components/MultiSelectFilter.vue'
import { feedbackIntents } from '../../../shared/posts/classification'
import type { FeedbackTag } from '../../../shared/posts/contracts'

defineProps<{ availableTopics: FeedbackTag[]; unavailable?: boolean; inline?: boolean }>()
const search = defineModel<string>('search', { required: true })
const topics = defineModel<string[]>('topics', { required: true })
const intents = defineModel<string[]>('intents', { required: true })
const id = useId()
</script>

<template>
  <div class="field field--wide">
    <label :for="`${id}-search`">Search feedback</label>
    <input :id="`${id}-search`" v-model="search" type="search" placeholder="Find feedback…" />
  </div>
  <MultiSelectFilter
    v-model="topics"
    class="field"
    :inline="inline"
    label="Topics"
    empty-label="All topics"
    clear-label="Clear topics"
    help="Matches any primary or related topic selected"
    :options="availableTopics.map((topic) => ({ value: topic.id, label: topic.name }))"
    :disabled="unavailable"
  />
  <MultiSelectFilter
    v-model="intents"
    class="field"
    :inline="inline"
    label="Intent"
    empty-label="All intents"
    clear-label="Clear intents"
    help="Matches any selected intent"
    :options="feedbackIntents.map(({ value, label }) => ({ value, label }))"
  />
</template>
