<script setup lang="ts">
import { useId } from 'vue'
import { detailTemplates, topicGroups } from '../../../shared/posts/classification'

export type TopicFields = {
  name: string
  icon: string
  description: string
  group: string
  templateKey: string
  templateVersion: number
}
const form = defineModel<TopicFields>({ required: true })
defineProps<{ disabled?: boolean; creating?: boolean }>()
const id = useId()

function selectTemplate(event: Event) {
  const key = (event.target as HTMLSelectElement).value
  const template = detailTemplates.find((item) => item.key === key)
  if (template) {
    form.value.templateKey = template.key
    form.value.templateVersion = template.version
  }
}
</script>

<template>
  <div class="topic-fields">
    <div class="field">
      <label :for="`${id}-name`">{{ creating ? 'New topic name' : 'Topic name' }}</label>
      <input :id="`${id}-name`" v-model="form.name" maxlength="40" required :disabled="disabled" />
    </div>
    <div class="field">
      <label :for="`${id}-icon`">Topic icon (optional)</label>
      <input :id="`${id}-icon`" v-model="form.icon" maxlength="16" :disabled="disabled" />
    </div>
    <div class="field description">
      <label :for="`${id}-description`">Short description</label>
      <input
        :id="`${id}-description`"
        v-model="form.description"
        maxlength="200"
        required
        :disabled="disabled"
      />
    </div>
    <div class="field">
      <label :for="`${id}-group`">Display group</label>
      <select :id="`${id}-group`" v-model="form.group" :disabled="disabled">
        <option v-for="group in topicGroups" :key="group.value" :value="group.value">
          {{ group.label }}
        </option>
      </select>
    </div>
    <div class="field">
      <label :for="`${id}-template`">Optional detail fields</label>
      <select
        :id="`${id}-template`"
        :value="form.templateKey"
        :disabled="disabled"
        :aria-describedby="`${id}-template-help`"
        @change="selectTemplate"
      >
        <option v-for="template in detailTemplates" :key="template.key" :value="template.key">
          {{ template.label }}
        </option>
      </select>
      <p :id="`${id}-template-help`" class="field-help">
        Applies to new assignments. Saved feedback keeps its existing fields.
      </p>
    </div>
  </div>
</template>

<style scoped>
.topic-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 16px;
  width: 100%;
}
.field {
  min-width: 0;
}
</style>
