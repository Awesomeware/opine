<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import { nextTick, ref } from 'vue'
import FeedbackTopicFields from './FeedbackTopicFields.vue'
import { useFeedbackTagEditor } from '../composables/useFeedbackTagEditor'
import type { FeedbackTag } from '../../../shared/posts/contracts'

const props = defineProps<{ tag: FeedbackTag; owner: string }>()
const emit = defineEmits<{ saved: [] }>()

const {
  form,
  busy,
  message,
  refreshError,
  refreshing,
  conflict,
  latest,
  save,
  loadLatest,
  reviewed,
} = useFeedbackTagEditor(props, () => emit('saved'))

const row = ref<HTMLElement | null>(null)

async function acceptConflict() {
  reviewed()
  await nextTick()
  row.value?.querySelector<HTMLInputElement>('input')?.focus()
}
</script>
<template>
  <section ref="row" :aria-label="`${tag.name} topic`" class="tag-row">
    <p class="tag-name">
      <span v-if="tag.icon" aria-hidden="true">{{ tag.icon }}</span>
      {{ tag.name }}
    </p>
    <form @submit.prevent="save">
      <FeedbackTopicFields
        :model-value="form"
        :disabled="busy || refreshing || !!refreshError"
        @update:model-value="Object.assign(form, $event)"
      />
      <label class="available">
        <input
          v-model="form.isActive"
          type="checkbox"
          :disabled="busy || refreshing || !!refreshError"
        />
        Available for new selections
      </label>
      <Button type="submit" :busy="busy" :disabled="conflict || refreshing || !!refreshError">
        Save topic
      </Button>
    </form>
    <p v-if="message" :id="`tag-${tag.id}-message`" role="status">{{ message }}</p>
    <Notice v-if="refreshError" role="alert">
      {{ refreshError }}
      <Button :busy="refreshing" @click="loadLatest">Retry latest topic</Button>
    </Notice>
    <div v-if="conflict">
      <Button type="button" :busy="refreshing" @click="loadLatest">Load latest topic</Button>
      <div v-if="latest">
        <p>
          Latest:
          <span v-if="latest.icon" aria-hidden="true">{{ latest.icon }}</span>
          {{ latest.name }} — {{ latest.isActive ? 'Available' : 'Inactive' }}
        </p>
        <p>{{ latest.description }}</p>
        <p>
          Group: {{ latest.group }} · Fields: {{ latest.templateKey }} (version
          {{ latest.templateVersion }})
        </p>
        <p v-if="!latest.icon">No icon.</p>
        <Button type="button" :disabled="refreshing" @click="acceptConflict">
          I’ve reviewed the latest topic
        </Button>
      </div>
    </div>
  </section>
</template>
<style scoped>
.tag-row {
  padding: 20px 0;
  border-bottom: 1px solid var(--color-border);
}
.tag-name {
  margin: 0 0 12px;
}
.help {
  color: var(--color-text-muted);
}
form {
  display: flex;
  gap: 16px;
  align-items: end;
  flex-wrap: wrap;
}
.field {
  flex: 1;
  min-width: 160px;
  max-width: 400px;
}
.available {
  display: flex;
  gap: 7px;
  align-items: center;
  min-height: 38px;
  font-size: 0.85rem;
}
p {
  margin: 12px 0 0;
  font-size: 0.85rem;
}
</style>
