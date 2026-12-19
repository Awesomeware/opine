<script setup lang="ts">
import FeedbackText from '../../components/FeedbackText.vue'
import { nextTick, ref } from 'vue'
import Button from '../../../../ui/app/components/Button.vue'
import type { ModerationResult } from '../../../shared/review/moderation-contracts'
import type { FeedbackComment } from '../../../shared/discussion/contracts'
import { contributionLabels } from '../../../shared/discussion/contribution-types'
import FeedbackCommentEditor from './FeedbackCommentEditor.vue'
import { preservesNativeContext } from '../../review/utils/native-context'
import FeedbackUserModeration from '../../review/components/FeedbackUserModeration.vue'

const props = defineProps<{
  restricted?: boolean
  manager?: boolean
  comment: FeedbackComment
  owner: string | null
  linked: boolean
  outside: boolean
  outsideFilter: boolean
}>()
const emit = defineEmits<{
  saved: [comment: FeedbackComment]
  moderated: [result: ModerationResult]
}>()
const moderation = ref<InstanceType<typeof FeedbackUserModeration> | null>(null)
const route = useRoute()
const editing = ref(false)
const editButton = ref<InstanceType<typeof Button> | null>(null)

function openModeration(event: MouseEvent) {
  if (!props.manager || preservesNativeContext(event)) return
  event.preventDefault()
  moderation.value?.open()
}

async function closeEditor() {
  editing.value = false
  await nextTick()
  editButton.value?.focus()
}

async function saved(comment: FeedbackComment) {
  // Restore focus before applying the saved classification, which may remove this row.
  await closeEditor()
  emit('saved', comment)
}
</script>
<template>
  <article
    :id="`comment-${comment.publicId}`"
    class="comment"
    :class="{ linked }"
    @contextmenu="openModeration"
  >
    <p v-if="outside" class="field-help">
      Linked comment ·
      {{ outsideFilter ? 'outside the selected filter' : 'outside the current page' }}
    </p>
    <header class="comment-header">
      <span class="author-initial" aria-hidden="true">
        {{ comment.author.name.trim().slice(0, 1).toUpperCase() }}
      </span>
      <div class="author-details">
        <div class="author-heading">
          <strong>{{ comment.author.name }}</strong>
          <span v-if="comment.type !== 'discussion'" class="contribution-label">
            <FeedbackContributionIcon v-if="comment.type" :type="comment.type" />
            {{ contributionLabels[comment.type] }}
          </span>
        </div>
        <div class="comment-timestamp">
          <time :datetime="comment.createdAt" :title="new Date(comment.createdAt).toLocaleString()">
            {{
              new Date(comment.createdAt).toLocaleTimeString('en-GB', {
                hour: '2-digit',
                minute: '2-digit',
                hourCycle: 'h23',
              })
            }}
            @
            {{
              new Date(comment.createdAt).toLocaleDateString('en-GB', {
                month: 'short',
                day: 'numeric',
              })
            }}
          </time>
          <span v-if="comment.editedAt" :title="new Date(comment.editedAt).toLocaleString()">
            Edited
          </span>
        </div>
      </div>
    </header>
    <FeedbackCommentEditor
      v-if="editing && owner"
      :owner="owner"
      :comment="comment"
      @saved="saved"
      @cancel="closeEditor"
    />
    <FeedbackText v-else :text="comment.body" />
    <FeedbackUserModeration
      v-if="manager"
      ref="moderation"
      :comment-id="comment.id"
      :post-id="comment.postId"
      :name="comment.author.name"
      @changed="emit('moderated', $event)"
    />
    <div class="comment-actions">
      <NuxtLink
        :to="{
          path: `/feedback/${comment.postPublicId}`,
          query: {
            ...route.query,
            contribution: comment.type === 'discussion' ? 'discussion' : undefined,
            response: undefined,
            comment: comment.publicId,
          },
        }"
      >
        {{ comment.type === 'discussion' ? 'Comment link' : 'Opinion link' }}
      </NuxtLink>
      <Button
        ref="editButton"
        variant="quiet"
        v-if="comment.canEdit && owner && !editing && !restricted"
        type="button"
        @click="editing = true"
      >
        {{ comment.type === 'discussion' ? 'Edit comment' : 'Edit opinion' }}
      </Button>
    </div>
  </article>
</template>
<style scoped>
.comment {
  padding: 1rem 0;
  border-bottom: 1px solid var(--color-border);
  scroll-margin-top: 2rem;
  overflow-wrap: anywhere;
}
.comment-header {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  flex-wrap: wrap;
  font-size: 0.85rem;
  margin-bottom: 0.5rem;
}
.comment-header strong {
  color: var(--color-text);
  font-weight: var(--font-weight-semibold);
}
.author-details {
  min-width: 0;
}
.author-heading,
.comment-timestamp {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.comment-timestamp {
  color: var(--color-text-muted);
  font-size: 0.75rem;
}
.author-initial {
  display: inline-grid;
  place-items: center;
  width: 1.8rem;
  height: 1.8rem;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
}
.contribution-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--color-text);
  font-size: 0.8rem;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  padding: 0.1rem 0.5rem;
  background: var(--color-surface);
}
.comment-actions {
  display: flex;
  gap: 1rem;
  align-items: center;
  flex-wrap: wrap;
  font-size: 0.8rem;
}
.comment-actions a {
  color: var(--color-text-muted);
}
.comment-actions a:hover {
  color: var(--color-text);
}
.linked {
  outline: 2px solid var(--color-accent);
  outline-offset: 4px;
}
</style>
