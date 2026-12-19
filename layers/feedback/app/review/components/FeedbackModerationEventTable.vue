<script setup lang="ts">
import type { ModerationEvent } from '../../../shared/review/moderation-contracts'
import { moderationEventLabel } from '../utils/moderation-labels'
defineProps<{ events: ModerationEvent[] }>()
</script>

<template>
  <div class="table-scroll" role="region" aria-label="Moderation events" tabindex="0">
    <table class="event-table">
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">Action</th>
          <th scope="col">Moderator</th>
          <th scope="col">User</th>
          <th scope="col">Feedback</th>
          <th scope="col">Note / details</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="event in events" :key="event.id">
          <td>
            <time :datetime="event.createdAt">
              {{ new Date(event.createdAt).toLocaleDateString() }}
              <small>
                {{
                  new Date(event.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                }}
              </small>
            </time>
          </td>
          <td>{{ moderationEventLabel(event.eventType) }}</td>
          <td>{{ event.actor?.name ?? 'System' }}</td>
          <td class="identity">
            {{ event.target?.name ?? '—' }}
            <small v-if="event.target" :title="event.target.id">{{ event.target.id }}</small>
          </td>
          <td class="feedback-title">
            {{ event.post?.title ?? (event.details.postId ? 'Unavailable feedback' : '—') }}
          </td>
          <td>
            <details
              v-if="
                event.details.interventionId ||
                event.details.note ||
                event.details.expiresAt ||
                event.details.hidden ||
                event.details.from ||
                event.details.to
              "
            >
              <summary>{{ event.details.note ? 'Note' : 'Details' }}</summary>
              <div class="event-details">
                <small v-if="event.details.interventionId">
                  Intervention {{ event.details.interventionId }}
                </small>
                <p v-if="event.details.note" class="note">Private note: {{ event.details.note }}</p>
                <p v-if="event.details.from || event.details.to">
                  {{ event.details.from ?? 'Unrestricted' }} →
                  {{ event.details.to ?? 'Unrestricted' }}
                </p>
                <p v-if="event.details.expiresAt">
                  Until {{ new Date(event.details.expiresAt).toLocaleString() }}
                </p>
                <p v-if="event.details.hidden">
                  Archived {{ event.details.hidden.posts }} posts,
                  {{ event.details.hidden.comments }} contributions,
                  {{ event.details.hidden.reactions }} reactions and
                  {{ event.details.hidden.responses }} responses.
                </p>
              </div>
            </details>
            <span v-else>—</span>
          </td>
        </tr>
        <tr v-if="!events.length">
          <td colspan="6" class="empty">No matching moderation events.</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./moderation-table.css" />
