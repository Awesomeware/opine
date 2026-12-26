<script setup lang="ts">
import { computed } from 'vue'
import FeedbackPostRow from '../components/FeedbackPostRow.vue'
import FeedbackClassification from '../components/FeedbackClassification.vue'
import SnippetPresentation from '../../../../ui/app/components/SnippetPresentation.vue'
import { getTopic } from '../../../shared/games'
import type { FeedbackPostSummary } from '../../../shared/posts/contracts'

const props = defineProps<{
  post: FeedbackPostSummary
  variant: 'inline' | 'chips' | 'columns' | 'borderless' | 'tags-first'
}>()

const borderless = computed(() => ['borderless', 'tags-first'].includes(props.variant))

// Short labels are proposals for list display only; form labels remain unchanged.
const shortLabels: Record<string, Record<string, string>> = {
  abilities: { names: 'Spells / abilities', classes: 'Class' },
  items: { names: 'Items', classes: 'Class / build' },
  encounters: { names: 'NPCs / encounters', zone: 'Zone' },
}
function fieldPriority(key: string) {
  return key === 'classes' ? 0 : key === 'zone' ? 1 : 2
}
const fields = computed(() =>
  (getTopic(props.post.classification.topicId)?.fields ?? [])
    .flatMap((field) => {
      const value = props.post.classification.details[field.key]
      const text = Array.isArray(value) ? value.join(', ') : value
      return text?.trim()
        ? [
            {
              key: field.key,
              label: shortLabels[props.post.classification.topicId]?.[field.key] ?? field.label,
              text,
            },
          ]
        : []
    })
    .sort((a, b) => fieldPriority(a.key) - fieldPriority(b.key)),
)
</script>

<template>
  <FeedbackPostRow :post="post">
    <template #summary>
      <SnippetPresentation v-if="!borderless" class="context-excerpt" :text="post.excerpt" />
      <div class="metadata-preview">
        <FeedbackClassification
          v-if="variant !== 'borderless'"
          :classification="{ ...post.classification, details: {} }"
          compact
        />
        <dl
          v-if="fields.length"
          class="details"
          :class="[variant, { chips: borderless, borderless }]"
          aria-label="Feedback context"
        >
          <div v-for="field in fields" :key="field.key" class="context-field">
            <dt>{{ variant === 'inline' ? `${field.label}:` : field.label }}</dt>
            <dd>{{ field.text }}</dd>
          </div>
        </dl>
        <template v-if="borderless">
          <FeedbackClassification
            v-if="variant === 'borderless'"
            :classification="{ ...post.classification, details: {} }"
            compact
          />
          <SnippetPresentation
            class="context-excerpt"
            :class="{ 'after-fields': variant === 'tags-first' }"
            :text="post.excerpt"
          />
        </template>
      </div>
    </template>
  </FeedbackPostRow>
</template>

<style scoped>
.metadata-preview {
  margin-bottom: var(--space-3);
}
.details {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
}
.context-field {
  min-width: 0;
}
dt {
  color: var(--color-text-muted);
  font-weight: var(--font-weight-normal);
}
dd {
  margin: 0;
  color: var(--color-text);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.inline {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-4);
}
.inline .context-field {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 0.35em;
}
.inline dt {
  flex-shrink: 0;
}
.inline dd {
  flex: 0 1 auto;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
.chips .context-field {
  display: flex;
  flex-direction: column;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-small);
  padding: var(--space-1) var(--space-2);
  max-width: 100%;
}
.chips dt {
  font-size: 0.75rem;
}
.borderless .context-field {
  border-color: transparent;
}
.context-excerpt {
  max-width: 85ch;
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.95rem;
}
.after-fields {
  margin-top: var(--space-3);
}
.columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2) var(--space-5);
  max-width: 48rem;
  border-left: 2px solid var(--color-border);
  padding-left: var(--space-3);
}
.columns dt {
  font-size: 0.75rem;
  margin-bottom: 0.125rem;
}
@media (max-width: 600px) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
