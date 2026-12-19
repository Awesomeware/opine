<script setup lang="ts">
import Button from '../../../../ui/app/components/Button.vue'
import type { ModerationOverview } from '../../../shared/review/moderation-contracts'
defineProps<{ feedback: ModerationOverview['feedback']; showDeleted: boolean }>()
const emit = defineEmits<{
  drilldown: [post: ModerationOverview['feedback'][number]]
  inspect: [publicId: string]
}>()
</script>

<template>
  <div class="table-scroll" role="region" aria-label="Moderated feedback" tabindex="0">
    <table>
      <thead>
        <tr>
          <th scope="col">Feedback</th>
          <th scope="col">Status</th>
          <th scope="col" class="number">Actions</th>
          <th scope="col"><span class="sr-only">Inspection</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="post in feedback" :key="post.postId">
          <th scope="row" class="feedback-title">
            <template v-if="post.publicId && !post.archived">
              <slot name="link" :post="post">
                <a :href="`/feedback/${post.publicId}`">{{ post.title }}</a>
              </slot>
            </template>
            <template v-else>{{ post.title ?? 'Unavailable feedback' }}</template>
          </th>
          <td>{{ !post.publicId ? 'Unavailable' : post.archived ? 'Deleted' : 'Visible' }}</td>
          <td class="number">
            <button
              type="button"
              class="count-link"
              :aria-label="`${post.count} actions for ${post.title ?? 'unavailable feedback'}`"
              @click="emit('drilldown', post)"
            >
              {{ post.count.toLocaleString() }}
            </button>
          </td>
          <td>
            <Button
              v-if="showDeleted && post.publicId"
              variant="quiet"
              @click="emit('inspect', post.publicId)"
            >
              Inspect
            </Button>
          </td>
        </tr>
        <tr v-if="!feedback.length">
          <td colspan="4" class="empty">No matching feedback actions.</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./moderation-table.css" />
