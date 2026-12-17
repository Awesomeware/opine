<script setup lang="ts">
import { computed } from 'vue'
import type { OfficialResponse } from '../../../shared/review/contracts'
import FeedbackText from '../../components/FeedbackText.vue'

const props = defineProps<{
  response: OfficialResponse
  featured?: boolean
  linked?: boolean
  outside?: boolean
}>()

const responseHref = computed(
  () => `/feedback/${props.response.postPublicId}?response=${props.response.publicId}`,
)
</script>

<template>
  <article
    :id="featured ? undefined : `response-${response.publicId}`"
    class="official-response"
    :class="{ linked }"
  >
    <p v-if="outside" class="outside">Linked official response · outside the current page</p>
    <header>
      <component :is="featured ? 'h2' : 'h3'">Official response</component>
    </header>
    <p class="response-byline">
      <strong>{{ response.author.name }}</strong>
      ·
      <time :datetime="response.createdAt" :title="new Date(response.createdAt).toLocaleString()">
        {{
          new Date(response.createdAt).toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
          })
        }}
        @
        {{
          new Date(response.createdAt).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
          })
        }}
      </time>
    </p>
    <FeedbackText :text="response.body" />
    <footer>
      <slot name="link" :href="responseHref"><a :href="responseHref">Response link</a></slot>
    </footer>
  </article>
</template>

<style scoped>
.official-response {
  background: var(--color-official-background);
  border-left: 3px solid var(--color-official);
  padding: 1rem 1.25rem;
  margin: 1rem 0;
  overflow-wrap: anywhere;
  scroll-margin-top: 2rem;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.5rem;
}
h2,
h3 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: var(--font-weight-bold);
  color: var(--color-official);
}
.response-byline {
  margin: 0.2rem 0 0.75rem;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}
.response-byline strong {
  font-weight: var(--font-weight-semibold);
}
footer {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  font-size: 0.8rem;
}
a,
:slotted(a) {
  color: var(--color-official);
}
.outside {
  color: var(--color-text-muted);
}
.outside {
  font-size: 0.8rem;
}
.linked {
  outline: 2px solid var(--color-official);
  outline-offset: 3px;
}
</style>
