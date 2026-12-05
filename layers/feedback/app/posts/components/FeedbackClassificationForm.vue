<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import GroupedChoice from '../../../../ui/app/components/GroupedChoice.vue'
import TextEntries from '../../../../ui/app/components/TextEntries.vue'
import Button from '../../../../ui/app/components/Button.vue'
import {
  feedbackIntents,
  topicGroups,
  getDetailTemplate,
  bugDetailFields,
} from '../../../shared/posts/classification'
import type { FeedbackTag } from '../../../shared/posts/contracts'
import type { ClassificationDraft } from '../utils/post-editor-input'

const props = withDefaults(
  defineProps<{
    topics: FeedbackTag[]
    retainedTopics?: string[]
    originalPrimary?: string
    originalTemplateKey?: string
    originalTemplateVersion?: number
    disabled?: boolean
    supportUrl?: string
    reportUrl?: string
    error?: string
  }>(),
  { retainedTopics: () => [] },
)
const model = defineModel<ClassificationDraft>({ required: true })
const emit = defineEmits<{ pending: [value: boolean] }>()
const id = useId()
const topicControl = ref<InstanceType<typeof GroupedChoice> | null>(null)
const intentControl = ref<InstanceType<typeof GroupedChoice> | null>(null)
const discardControl = ref<InstanceType<typeof Button> | null>(null)
let changedControl: 'topic' | 'intent' = 'topic'
const pending = ref<ClassificationDraft | null>(null)
const discarded = ref<string[]>([])
watch(pending, async (value) => {
  emit('pending', !!value)
  await nextTick()
  if (value) discardControl.value?.focus()
  else (changedControl === 'topic' ? topicControl.value : intentControl.value)?.focus()
})
const template = computed(() =>
  getDetailTemplate(model.value.templateKey, model.value.templateVersion),
)
const fields = computed(() => [
  ...(template.value?.fields ?? []),
  ...(model.value.intent === 'broken' ? bugDetailFields : []),
])
const topicOptions = computed(() =>
  props.topics
    .filter(
      (topic) =>
        topic.isActive ||
        topic.id === props.originalPrimary ||
        topic.id === model.value.primaryTopicId,
    )
    .map((topic) => ({
      value: topic.id,
      label: topic.name,
      description: topic.description,
      disabled: !topic.isActive && topic.id !== props.originalPrimary,
      group: topicGroups.find((group) => group.value === topic.group)?.label ?? topic.group,
    })),
)
const selectedTopic = computed(() =>
  props.topics.find((topic) => topic.id === model.value.primaryTopicId),
)
const intentOptions = feedbackIntents.map((intent) => ({
  value: intent.value,
  label: intent.label,
  description: intent.prompt,
}))
const primary = computed({ get: () => model.value.primaryTopicId, set: changeTopic })
const intent = computed({ get: () => model.value.intent, set: changeIntent })
const related = computed(() =>
  props.topics.filter(
    (topic) =>
      topic.id !== model.value.primaryTopicId &&
      (topic.isActive ||
        props.retainedTopics.includes(topic.id) ||
        model.value.relatedTopicIds.includes(topic.id)),
  ),
)

function propose(next: ClassificationDraft) {
  const nextFields = [
    ...(getDetailTemplate(next.templateKey, next.templateVersion)?.fields ?? []),
    ...(next.intent === 'broken' ? bugDetailFields : []),
  ]
  const compatible = new Set(
    nextFields
      .filter((field) =>
        fields.value.some(
          (current) =>
            current.key === field.key &&
            current.kind === field.kind &&
            (field.kind !== 'names' || current.label === field.label) &&
            JSON.stringify(current.options) === JSON.stringify(field.options),
        ),
      )
      .map((field) => field.key),
  )
  const removed = Object.keys(model.value.details).filter(
    (key) => !compatible.has(key) && String(model.value.details[key]).trim(),
  )
  next.details = Object.fromEntries(
    Object.entries(model.value.details).filter(([key]) => compatible.has(key)),
  )
  if (removed.length) {
    discarded.value = removed.map(
      (key) => fields.value.find((field) => field.key === key)?.label ?? key,
    )
    pending.value = next
  } else {
    model.value = next
  }
}
function changeTopic(topicId: string) {
  changedControl = 'topic'
  const topic = props.topics.find((item) => item.id === topicId)
  if (!topic) return
  propose({
    ...model.value,
    primaryTopicId: topicId,
    templateKey:
      topicId === props.originalPrimary
        ? (props.originalTemplateKey ?? topic.templateKey)
        : topic.templateKey,
    templateVersion:
      topicId === props.originalPrimary
        ? (props.originalTemplateVersion ?? topic.templateVersion)
        : topic.templateVersion,
    relatedTopicIds: model.value.relatedTopicIds.filter((value) => value !== topicId),
  })
}
function changeIntent(value: string) {
  changedControl = 'intent'
  propose({ ...model.value, intent: value as ClassificationDraft['intent'] })
}
function confirmDiscard() {
  if (pending.value) model.value = pending.value
  pending.value = null
}
function setDetail(key: string, value: string | string[]) {
  model.value = { ...model.value, details: { ...model.value.details, [key]: value } }
}
function toggleRelated(topicId: string, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  model.value = {
    ...model.value,
    relatedTopicIds: checked
      ? [...model.value.relatedTopicIds, topicId]
      : model.value.relatedTopicIds.filter((value) => value !== topicId),
  }
}
</script>

<template>
  <div class="classification-form">
    <GroupedChoice
      ref="topicControl"
      v-model="primary"
      label="What is this about?"
      :options="topicOptions"
      searchable
      :disabled="disabled || !!pending"
      :error="error"
    />
    <p
      v-if="
        selectedTopic &&
        model.primaryTopicId !== originalPrimary &&
        (selectedTopic.templateKey !== model.templateKey ||
          selectedTopic.templateVersion !== model.templateVersion)
      "
      role="alert"
    >
      This topic’s details have changed.
      <Button type="button" @click="changeTopic(selectedTopic.id)">
        Review updated topic details
      </Button>
    </p>
    <GroupedChoice
      ref="intentControl"
      v-model="intent"
      label="What is the nature of the feedback?"
      compact
      :options="intentOptions"
      :disabled="disabled || !!pending"
    />
    <div v-if="pending" role="alert" class="discard">
      <p>
        Changing classification will remove these details: {{ discarded.join(', ') }}. Your title,
        feedback and suggested improvement will be kept.
      </p>
      <Button ref="discardControl" type="button" @click="confirmDiscard">
        Discard affected details
      </Button>
      <Button type="button" @click="pending = null">Keep current classification</Button>
    </div>
    <p v-if="model.templateKey === 'service'" class="field-help">
      Describe the support process and experience, not an individual ticket. All details are public:
      do not include account details, ticket IDs or payment data.
      <a v-if="supportUrl" :href="supportUrl">Contact support privately</a>
    </p>
    <p v-if="model.templateKey === 'enforcement'" class="field-help">
      Describe policy and enforcement experience, not reports against individual players. All
      details are public; use the game's private reporting channel for individual reports.
      <a v-if="reportUrl" :href="reportUrl">Report privately</a>
    </p>
    <template v-for="expanded in [false, true]" :key="String(expanded)">
      <component
        :is="expanded ? 'details' : 'div'"
        v-if="fields.some((field) => !!field.expanded === expanded)"
        class="specifics"
      >
        <summary v-if="expanded">Add more details (optional)</summary>
        <template
          v-for="field in fields.filter((value) => !!value.expanded === expanded)"
          :key="field.key"
        >
          <TextEntries
            v-if="field.kind === 'names'"
            :label="field.label"
            :model-value="
              Array.isArray(model.details[field.key]) ? (model.details[field.key] as string[]) : []
            "
            :maxlength="field.maxLength"
            :disabled="disabled || !!pending"
            @update:model-value="setDetail(field.key, $event)"
          />
          <div v-else class="field">
            <label :for="`${id}-${field.key}`">{{ field.label }} (optional)</label>
            <select
              v-if="field.kind === 'choice'"
              :id="`${id}-${field.key}`"
              :value="model.details[field.key] ?? ''"
              :disabled="disabled || !!pending"
              @change="setDetail(field.key, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">Not specified</option>
              <option v-for="option in field.options" :key="option" :value="option">
                {{ option }}
              </option>
            </select>
            <input
              v-else
              :id="`${id}-${field.key}`"
              :value="model.details[field.key] ?? ''"
              :maxlength="field.maxLength"
              :disabled="disabled || !!pending"
              @input="setDetail(field.key, ($event.target as HTMLInputElement).value)"
            />
          </div>
        </template>
      </component>
    </template>
    <slot />
    <details>
      <summary>Related topics (optional)</summary>
      <fieldset :disabled="disabled || !!pending">
        <legend>Choose up to two related topics</legend>
        <label v-for="topic in related" :key="topic.id" class="related">
          <input
            type="checkbox"
            :checked="model.relatedTopicIds.includes(topic.id)"
            :disabled="
              !model.relatedTopicIds.includes(topic.id) &&
              (!topic.isActive || model.relatedTopicIds.length >= 2)
            "
            @change="toggleRelated(topic.id, $event)"
          />
          {{ topic.name }}{{ topic.isActive ? '' : ' (unavailable)' }}
        </label>
      </fieldset>
    </details>
  </div>
</template>
<style scoped>
.classification-form,
.specifics {
  display: grid;
  gap: var(--space-5);
}
.field {
  display: grid;
  gap: var(--space-2);
}
summary {
  cursor: pointer;
  font-weight: var(--font-weight-bold);
  margin-bottom: var(--space-3);
}
.related {
  display: flex;
  gap: var(--space-2);
  margin-block: var(--space-2);
}
.discard {
  padding: var(--space-4);
  border: 1px solid var(--color-border);
}
fieldset {
  border: 0;
  padding: 0;
}
</style>
