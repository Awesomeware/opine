<script setup lang="ts">
import { computed } from 'vue'
import Badge from '../../../../ui/app/components/Badge.vue'
import FeedbackTags from './FeedbackTags.vue'
import {
  feedbackIntents,
  getDetailTemplate,
  bugDetailFields,
} from '../../../shared/posts/classification'
import type { FeedbackClassification } from '../../../shared/posts/classification'
import type { FeedbackTag } from '../../../shared/posts/contracts'

const props = defineProps<{
  classification: FeedbackClassification
  topics: FeedbackTag[]
  compact?: boolean
}>()
const primary = computed(() =>
  props.topics.find((topic) => topic.id === props.classification.primaryTopicId),
)
const related = computed(() =>
  props.topics.filter((topic) => props.classification.relatedTopicIds.includes(topic.id)),
)
const intent = computed(() =>
  feedbackIntents.find((intent) => intent.value === props.classification.intent),
)
const fields = computed(() =>
  [
    ...(getDetailTemplate(props.classification.templateKey, props.classification.templateVersion)
      ?.fields ?? []),
    ...(props.classification.intent === 'broken' ? bugDetailFields : []),
  ].filter((field) => String(props.classification.details[field.key] ?? '').trim()),
)
const subject = computed(() =>
  fields.value
    .filter((field) => field.kind === 'names')
    .map((field) => display(props.classification.details[field.key]))
    .join(' · '),
)
function display(value: string | string[] | undefined) {
  return Array.isArray(value) ? value.join(', ') : value
}
</script>
<template>
  <div class="classification">
    <div class="labels">
      <Badge v-if="primary" shape="pill" :icon="primary.icon">{{ primary.name }}</Badge>
      <Badge v-if="intent" shape="pill">{{ intent.label }}</Badge>
    </div>
    <p v-if="compact && subject" class="subject">{{ subject }}</p>
    <template v-if="!compact">
      <dl v-if="fields.length">
        <div v-for="field in fields" :key="field.key">
          <dt>{{ field.label }}</dt>
          <dd>{{ display(classification.details[field.key]) }}</dd>
        </div>
      </dl>
      <FeedbackTags :tags="related" />
    </template>
  </div>
</template>
<style scoped>
.classification {
  margin-block: var(--space-3);
}
.labels {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
.subject {
  margin: var(--space-2) 0;
  color: var(--color-text-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
dl {
  display: grid;
  gap: var(--space-3);
}
dt {
  font-weight: var(--font-weight-bold);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
