<script setup lang="ts">
import { getTopic } from '../../../shared/games'
import type { ReviewLabel, ReviewPost } from '../../../shared/review/private-contracts'
import Badge from '../../../../ui/app/components/Badge.vue'
import Checkbox from '../../../../ui/app/components/Checkbox.vue'
import Icon from '../../../../ui/app/components/Icon.vue'
import IconButton from '../../../../ui/app/components/IconButton.vue'
import ListRow from '../../../../ui/app/components/ListRow.vue'
import Menu from '../../../../ui/app/components/Menu.vue'
import MenuItem from '../../../../ui/app/components/MenuItem.vue'
import MenuSeparator from '../../../../ui/app/components/MenuSeparator.vue'

withDefaults(
  defineProps<{
    post: ReviewPost
    selected: boolean
    disabled: boolean
    selectionDisabled?: boolean
  }>(),
  { selectionDisabled: false },
)
const emit = defineEmits<{ select: [selected: boolean]; change: [label: ReviewLabel] }>()
</script>

<template>
  <ListRow :selected="selected" tabindex="-1" class="review-row">
    <template #selection>
      <Checkbox
        :model-value="selected"
        :label="`Select ${post.title}`"
        hide-label
        :disabled="disabled || selectionDisabled"
        @update:model-value="emit('select', $event)"
      />
    </template>
    <template #title>
      <span class="review-title">
        <slot name="title"><a :href="`/feedback/${post.publicId}`">{{ post.title }}</a></slot>
      </span>
    </template>
    <template #badges>
      <Badge v-if="post.label" :tone="post.label === 'resolved' ? 'complete' : 'review'">
        {{ post.label === 'resolved' ? 'Resolved' : 'Needs action' }}
      </Badge>
      <Badge v-if="post.lockedAt">Locked</Badge>
    </template>
    <template #metadata>
      <span v-if="getTopic(post.classification.topicId)" class="review-tag">
        <span v-if="getTopic(post.classification.topicId)?.icon" aria-hidden="true">
          {{ getTopic(post.classification.topicId)?.icon }}
        </span>
        {{ getTopic(post.classification.topicId)?.name }}
      </span>
      <span>{{ post.author.name }}</span>
      <span aria-hidden="true">·</span>
      <time :datetime="post.createdAt">
        {{ new Date(post.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) }}
      </time>
      <span v-if="post.latestResponsePublicId" class="review-response">
        <slot name="response">
          <a :href="`/feedback/${post.publicId}?response=${post.latestResponsePublicId}`">
            <span aria-hidden="true">↳</span>
            Official response
          </a>
        </slot>
      </span>
      <span
        v-if="post.latestResponsePublicId && post.commentsSinceResponse !== null"
        :class="{ 'review-new-comments': post.commentsSinceResponse > 0 }"
        :title="`${post.commentsSinceResponse} member comments since the latest official response`"
      >
        {{ post.commentsSinceResponse }} new member
        {{ post.commentsSinceResponse === 1 ? 'comment' : 'comments' }}
        <span class="counter-explanation">since the latest official response</span>
      </span>
    </template>
    <template #actions>
      <Menu>
        <template #trigger="{ props }">
          <IconButton v-bind="props" :label="`Actions for ${post.title}`" :disabled="disabled">
            <Icon name="ellipsis" />
          </IconButton>
        </template>
        <MenuItem :disabled="disabled" @select="emit('change', 'needs_action')">
          Mark needs action
        </MenuItem>
        <MenuItem :disabled="disabled" @select="emit('change', 'resolved')">Mark resolved</MenuItem>
        <MenuSeparator />
        <MenuItem :disabled="disabled || post.label === null" @select="emit('change', null)">
          Clear review state
        </MenuItem>
      </Menu>
    </template>
  </ListRow>
</template>

<style scoped>
.review-title a,
.review-title :slotted(a) {
  color: var(--color-text);
  text-decoration: none;
}
.review-title a:hover,
.review-title a:focus-visible,
.review-title :slotted(a:hover),
.review-title :slotted(a:focus-visible) {
  color: var(--color-accent);
  text-decoration: underline;
}
.review-tag {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: 1px 6px;
  border-radius: var(--radius-small);
  color: var(--color-badge-text);
  background: var(--color-badge-background);
}
.review-response a,
.review-response :slotted(a) {
  color: var(--color-official);
  text-decoration: none;
}
.review-response a:hover,
.review-response a:focus-visible,
.review-response :slotted(a:hover),
.review-response :slotted(a:focus-visible) {
  text-decoration: underline;
}
.counter-explanation {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.review-new-comments {
  color: var(--color-text);
  font-weight: var(--font-weight-semibold);
}
</style>
