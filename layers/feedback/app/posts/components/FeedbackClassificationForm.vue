<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import { computed, nextTick, ref, useId, watch } from 'vue'
import GroupedChoice from '../../../../ui/app/components/GroupedChoice.vue'
import OptionInput from '../../../../ui/app/components/OptionInput.vue'
import { choiceValues, serializeChoices } from '../../../shared/games/choice-values'
import TextEntries from '../../../../ui/app/components/TextEntries.vue'
import Button from '../../../../ui/app/components/Button.vue'
import { feedbackIntents } from '../../../shared/posts/classification'
import { topics, topicGroups, getTopic } from '../../../shared/games'
import type { ClassificationDraft } from '../utils/post-editor-input'

defineProps<{
  disabled?: boolean
  supportUrl?: string
  reportUrl?: string
  error?: string
}>()
const model = defineModel<ClassificationDraft>({ required: true })
const emit = defineEmits<{ pending: [value: boolean] }>()
const id = useId()
const topicControl = ref<InstanceType<typeof GroupedChoice> | null>(null)
const intentControl = ref<InstanceType<typeof GroupedChoice> | null>(null)
const discardControl = ref<InstanceType<typeof Button> | null>(null)
let changedControl: 'topic' | 'intent' = 'topic'
const pending = ref<ClassificationDraft | null>(null)
const discarded = ref<string[]>([])
const choicePending = ref<Record<string, boolean>>({})
const choiceInvalid = ref<Record<string, boolean>>({})
const hasPendingText = computed(() => fields.value.some((field) => choicePending.value[field.key]))

watch(pending, async (value) => {
  await nextTick()
  if (value) discardControl.value?.focus()
  else (changedControl === 'topic' ? topicControl.value : intentControl.value)?.focus()
})
const selectedTopic = computed(() => getTopic(model.value.topicId))
const fields = computed(() => selectedTopic.value?.fields ?? [])
watch(
  () =>
    !!pending.value ||
    hasPendingText.value ||
    fields.value.some((field) => choiceInvalid.value[field.key]),
  (value) => emit('pending', value),
  { immediate: true, flush: 'sync' },
)
watch(fields, (value) => {
  const keys = new Set(value.filter((field) => field.kind === 'choice').map((field) => field.key))
  choicePending.value = Object.fromEntries(
    Object.entries(choicePending.value).filter(([key]) => keys.has(key)),
  )
  choiceInvalid.value = Object.fromEntries(
    Object.entries(choiceInvalid.value).filter(([key]) => keys.has(key)),
  )
})
const topicOptions = topics.map((topic) => ({
  value: topic.id,
  label: topic.name,
  description: topic.description,
  group: topicGroups.find((group) => group.value === topic.group)?.label ?? topic.group,
}))
const intentOptions = feedbackIntents.map((intent) => ({
  value: intent.value,
  label: intent.label,
  description: intent.prompt,
}))
const primary = computed({ get: () => model.value.topicId, set: changeTopic })
const intent = computed({ get: () => model.value.intent, set: changeIntent })

function propose(next: ClassificationDraft) {
  const nextFields = getTopic(next.topicId)?.fields ?? []
  const compatible = new Set(
    nextFields
      .filter((field) =>
        fields.value.some(
          (current) =>
            current.key === field.key &&
            current.kind === field.kind &&
            (field.kind !== 'names' || current.label === field.label) &&
            (field.kind !== 'choice' ||
              current.kind !== 'choice' ||
              (field.multiple === current.multiple &&
                field.limit === current.limit &&
                field.options.length === current.options.length &&
                field.options.every((option, index) => option === current.options[index]))),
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
  if (hasPendingText.value) return
  changedControl = 'topic'
  if (!getTopic(topicId)) return
  propose({ ...model.value, topicId })
}
function changeIntent(value: string) {
  if (hasPendingText.value) return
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
</script>

<template>
  <div class="classification-form">
    <GroupedChoice
      ref="topicControl"
      v-model="primary"
      label="What is this about?"
      :options="topicOptions"
      searchable
      collapsible
      :disabled="disabled || !!pending || hasPendingText"
      :error="error"
    />
    <GroupedChoice
      ref="intentControl"
      v-model="intent"
      label="What is the nature of the feedback?"
      compact
      :options="intentOptions"
      :disabled="disabled || !!pending || hasPendingText"
    />
    <p v-if="hasPendingText" class="field-help" role="status">
      Select an option or clear your search before changing classification or saving.
    </p>
    <Notice v-if="pending" as="div" role="alert">
      <p>
        Changing classification will remove these details: {{ discarded.join(', ') }}. Your title,
        feedback will be kept.
      </p>
      <Button ref="discardControl" type="button" @click="confirmDiscard">
        Discard affected details
      </Button>
      <Button type="button" @click="pending = null">Keep current classification</Button>
    </Notice>
    <p v-if="selectedTopic?.privacyHelp" class="field-help">
      {{ selectedTopic.privacyHelp }}
      <a v-if="selectedTopic.privateContact === 'support' && supportUrl" :href="supportUrl">
        Contact support privately
      </a>
      <a v-if="selectedTopic.privateContact === 'report' && reportUrl" :href="reportUrl">
        Report privately
      </a>
    </p>
    <div v-if="fields.length" class="specifics">
      <template v-for="field in fields" :key="field.key">
        <OptionInput
          v-if="field.kind === 'choice'"
          :label="`${field.label} (optional)`"
          :options="field.options"
          :multiple="field.multiple"
          :limit="field.limit"
          :model-value="choiceValues(model.details[field.key], field)"
          :disabled="disabled || !!pending"
          @pending="choicePending[field.key] = $event"
          @invalid="choiceInvalid[field.key] = $event"
          @update:model-value="setDetail(field.key, serializeChoices($event, field))"
        />
        <TextEntries
          v-else-if="field.kind === 'names'"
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
          <input
            :id="`${id}-${field.key}`"
            :value="model.details[field.key] ?? ''"
            :maxlength="field.maxLength"
            :disabled="disabled || !!pending"
            @input="setDetail(field.key, ($event.target as HTMLInputElement).value)"
          />
        </div>
      </template>
    </div>
    <slot />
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
</style>
