<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import { nextTick, ref, watch } from 'vue'
import FeedbackOfficialResponse from './FeedbackOfficialResponse.vue'
import { useOfficialResponses } from '../composables/useOfficialResponses'

const props = defineProps<{ postPublicId: string }>()
const emit = defineEmits<{ settled: [value: boolean] }>()
const route = useRoute()
const {
  responses,
  target,
  visibleResponses,
  nextCursor,
  loaded,
  loading,
  error,
  targetError,
  load,
  refresh,
} = useOfficialResponses(props.postPublicId)
const items = ref<HTMLDivElement | null>(null)

watch([loaded, error], () => emit('settled', loaded.value || !!error.value), { immediate: true })

watch([target, loaded, error], async () => {
  if (!target.value || (!loaded.value && !error.value)) return
  await nextTick()
  document.getElementById(`response-${target.value.publicId}`)?.scrollIntoView({ block: 'center' })
})

async function loadMore() {
  const previousCount = responses.value.length
  const focusedElement = document.activeElement
  await load(true)
  await nextTick()
  if (
    !error.value &&
    (document.activeElement === focusedElement || document.activeElement === document.body)
  ) {
    const nextResponse = responses.value[previousCount]
    const index = nextResponse ? visibleResponses.value.indexOf(nextResponse) : -1
    const item = items.value?.children.item(index)
    if (item instanceof HTMLElement) item.focus()
  }
}

function scrollToResponse(event: MouseEvent, publicId: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  document.getElementById(`response-${publicId}`)?.scrollIntoView({ block: 'center' })
}

defineExpose({ refresh })
</script>
<template>
  <section class="official-responses" aria-labelledby="official-responses-heading">
    <h2 id="official-responses-heading">Official responses</h2>
    <Notice v-if="error || targetError" role="alert">
      {{ error || targetError }}
      <Button @click="refresh()">Retry official responses</Button>
    </Notice>
    <p v-if="loading" role="status">Loading official responses…</p>
    <p v-else-if="loaded && !visibleResponses.length" class="field-help">
      No official responses yet.
    </p>
    <div ref="items">
      <FeedbackOfficialResponse
        v-for="response in visibleResponses"
        :key="response.id"
        :response="response"
        :linked="route.query.response === response.publicId"
        :outside="!responses.some((item) => item.id === response.id)"
        tabindex="-1"
      >
        <template #link>
          <NuxtLink
            :to="{ query: { ...route.query, response: response.publicId, comment: undefined } }"
            @click="scrollToResponse($event, response.publicId)"
          >
            Response link
          </NuxtLink>
        </template>
      </FeedbackOfficialResponse>
    </div>
    <Button v-if="nextCursor" :busy="loading" :disabled="loading" @click="loadMore">
      Load more responses
    </Button>
  </section>
</template>
<style scoped>
.official-responses {
  border-top: 1px solid var(--color-border);
  margin-top: 1.5rem;
  padding-top: 1.5rem;
}
h2 {
  margin: 0 0 0.75rem;
  font-size: 1.5rem;
}
</style>
