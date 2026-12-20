<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import FeedbackTopicFields from './FeedbackTopicFields.vue'
import { useFeedbackTagManagement } from '../composables/useFeedbackTagManagement'

const props = defineProps<{ owner: string }>()

const { tags, ready, allowed, loading, error, createError, form, busy, load, create } =
  useFeedbackTagManagement(props)
</script>
<template>
  <Notice v-if="error" role="alert">
    {{ error }}
    <Button type="button" :busy="loading" @click="load">Reload topics</Button>
  </Notice>
  <Notice v-if="createError" id="new-tag-error" role="alert">{{ createError }}</Notice>
  <p v-if="loading" role="status">Loading topics…</p>
  <p v-if="ready && !allowed">Only administrators can manage topics.</p>
  <template v-if="allowed">
    <p class="help">
      Topics classify feedback. Disabling a topic prevents new selections and keeps it on existing
      posts.
    </p>
    <form class="create-tag" @submit.prevent="create">
      <FeedbackTopicFields
        :model-value="form"
        creating
        :disabled="busy"
        @update:model-value="Object.assign(form, $event)"
      />
      <Button type="submit" :busy="busy" variant="primary">Create topic</Button>
    </form>
    <div class="tag-list">
      <FeedbackTagAdminRow
        v-for="tag in tags"
        :key="tag.id"
        :tag="tag"
        :owner="owner"
        @saved="load"
      />
    </div>
  </template>
</template>
<style scoped>
.help {
  color: var(--color-text-muted);
  max-width: 650px;
}
.create-tag {
  display: flex;
  align-items: end;
  gap: 12px;
  flex-wrap: wrap;
  margin: 24px 0;
}
.create-tag .field {
  flex: 1;
  max-width: 400px;
  min-width: 160px;
}
.tag-list {
  border-top: 1px solid var(--color-border);
}
</style>
