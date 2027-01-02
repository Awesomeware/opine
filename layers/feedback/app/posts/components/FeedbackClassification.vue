<script setup lang="ts">
import { computed, type Component } from 'vue'
import Badge from '../../../../ui/app/components/Badge.vue'
import { feedbackIntents } from '../../../shared/posts/classification'
import type { FeedbackClassification } from '../../../shared/posts/classification'
import { getTopic } from '../../../shared/games'

const props = defineProps<{
  classification: FeedbackClassification
  compact?: boolean
  linkComponent?: Component
  topicHref?: string
  intentHref?: string
  topicSelected?: boolean
  intentSelected?: boolean
}>()
const primary = computed(() => getTopic(props.classification.topicId))
const intent = computed(() =>
  feedbackIntents.find((intent) => intent.value === props.classification.intent),
)
const shortLabels: Record<string, Record<string, string>> = {
  abilities: { names: 'Spells / abilities', classes: 'Class' },
  items: { names: 'Items', classes: 'Class / build' },
  encounters: { names: 'NPCs / encounters', zone: 'Zone' },
}
function fieldPriority(key: string) {
  return key === 'classes' ? 0 : key === 'zone' ? 1 : 2
}
const fields = computed(() => {
  const populated = (primary.value?.fields ?? []).filter((field) =>
    String(props.classification.details[field.key] ?? '').trim(),
  )
  return props.compact
    ? populated.sort((a, b) => fieldPriority(a.key) - fieldPriority(b.key))
    : populated
})
function fieldLabel(key: string, label: string) {
  return props.compact ? (shortLabels[props.classification.topicId]?.[key] ?? label) : label
}
function preventSelectedNavigation(event: MouseEvent, selected?: boolean) {
  if (selected) {
    event.preventDefault()
  }
}
function display(value: string | string[] | undefined) {
  return Array.isArray(value) ? value.join(', ') : value
}
</script>
<template>
  <div class="classification">
    <div class="labels">
      <Badge
        v-if="primary"
        :as="topicHref ? (linkComponent ?? 'a') : 'span'"
        :href="topicHref"
        @click.capture="preventSelectedNavigation($event, topicSelected)"
        :aria-label="topicHref ? `Filter by topic: ${primary.name}` : undefined"
        shape="pill"
        :icon="primary.icon"
      >
        {{ primary.name }}
      </Badge>
      <Badge
        v-if="intent"
        :as="intentHref ? (linkComponent ?? 'a') : 'span'"
        :href="intentHref"
        @click.capture="preventSelectedNavigation($event, intentSelected)"
        :aria-label="intentHref ? `Filter by feedback type: ${intent.label}` : undefined"
        shape="pill"
      >
        {{ intent.label }}
      </Badge>
    </div>
    <dl v-if="fields.length" :class="{ compact }" aria-label="Feedback context">
      <div v-for="field in fields" :key="field.key">
        <dt>{{ fieldLabel(field.key, field.label) }}</dt>
        <dd>{{ display(classification.details[field.key]) }}</dd>
      </div>
    </dl>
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
.compact {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: var(--space-3) 0 0;
  font-size: 0.875rem;
  line-height: 1.5;
}
.compact > div {
  min-width: 0;
  max-width: 100%;
  border: 1px solid transparent;
  border-radius: var(--radius-small);
  padding: var(--space-1) var(--space-2);
}
.compact dt {
  color: var(--color-text-muted);
  font-size: 0.75rem;
  font-weight: var(--font-weight-normal);
}
</style>
