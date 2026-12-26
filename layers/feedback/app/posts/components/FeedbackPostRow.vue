<script setup lang="ts">
import FeedbackClassification from './FeedbackClassification.vue'
import FeedbackResponseIndicator from '../../review/components/FeedbackResponseIndicator.vue'
import SnippetPresentation from '../../../../ui/app/components/SnippetPresentation.vue'
import Icon from '../../../../ui/app/components/Icon.vue'
import Badge from '../../../../ui/app/components/Badge.vue'
import type { FeedbackPostSummary } from '../../../shared/posts/contracts'

defineProps<{ post: FeedbackPostSummary }>()
</script>

<template>
  <article class="post-row">
    <div class="post-content">
      <h2>
        <slot name="title"><a :href="`/feedback/${post.publicId}`">{{ post.title }}</a></slot>
      </h2>
      <slot name="summary">
        <slot name="classification">
          <FeedbackClassification :classification="post.classification" compact />
        </slot>
        <SnippetPresentation class="row-excerpt" :text="post.excerpt" />
      </slot>
      <p class="row-byline">
        <span>{{ post.author.name }}</span>
        <span aria-hidden="true">·</span>
        <time :datetime="post.createdAt">
          {{ new Date(post.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) }}
        </time>
      </p>
      <div class="row-counts" aria-label="Participation counts">
        <span role="img" :aria-label="`${post.opinionCount} opinions`" title="Opinions">
          <Icon name="suggestion" illustrated />
          {{ post.opinionCount }}
        </span>
        <span
          role="img"
          :aria-label="`${post.discussionCount} Discussion comments`"
          title="Discussion comments"
        >
          <Icon name="discussion" illustrated />
          {{ post.discussionCount }}
        </span>
        <span role="img" :aria-label="`${post.agreeCount} thumbs up`" title="Thumbs up">
          <Icon name="agree" />
          {{ post.agreeCount }}
        </span>
        <span role="img" :aria-label="`${post.disagreeCount} thumbs down`" title="Thumbs down">
          <Icon name="disagree" />
          {{ post.disagreeCount }}
        </span>
      </div>
    </div>
    <div class="row-metadata" :class="{ 'with-review': $slots.review }">
      <div v-if="post.latestResponsePublicId || post.lockedAt" class="row-status">
        <FeedbackResponseIndicator
          v-if="post.latestResponsePublicId"
          :post-public-id="post.publicId"
          :response-public-id="post.latestResponsePublicId"
        />
        <Badge v-if="post.lockedAt">Locked</Badge>
      </div>
      <slot name="review" />
    </div>
  </article>
</template>

<style scoped>
.post-row {
  display: flex;
  gap: var(--space-5);
  justify-content: space-between;
  align-items: flex-start;
  padding: var(--space-5) var(--space-2);
  border-bottom: 1px solid var(--color-border);
}
.post-content {
  min-width: 0;
  flex: 1;
}
h2 {
  font-family: var(--font-body);
  font-weight: var(--font-weight-bold);
  font-size: 1.05rem;
  line-height: 1.4;
  margin: 0 0 var(--space-2);
  overflow-wrap: anywhere;
}
h2 a,
h2 :slotted(a) {
  color: var(--color-text);
  text-decoration: none;
}
h2 a:hover,
h2 a:focus-visible,
h2 :slotted(a:hover),
h2 :slotted(a:focus-visible) {
  color: var(--color-accent);
  text-decoration: underline;
}
.row-excerpt {
  max-width: 85ch;
  margin: 0 0 var(--space-3);
  color: var(--color-text-muted);
  font-size: 0.95rem;
}
.row-byline {
  display: flex;
  flex-wrap: wrap;
  gap: 0 0.35em;
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.8rem;
  overflow-wrap: anywhere;
}
.row-counts {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: var(--space-2);
  color: var(--color-text-muted);
  font-size: 0.8rem;
}
.row-counts span {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}
.row-metadata {
  display: grid;
  gap: var(--space-3);
  flex-shrink: 0;
  max-width: 100%;
}
.with-review {
  width: 18rem;
}
.row-status {
  align-items: flex-start;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2);
  flex-shrink: 0;
  margin-top: 4px;
}
@media (max-width: 640px) {
  .post-row {
    gap: var(--space-3);
    flex-direction: column;
  }
  .row-status {
    justify-content: flex-start;
    margin-top: 0;
  }
}
</style>
