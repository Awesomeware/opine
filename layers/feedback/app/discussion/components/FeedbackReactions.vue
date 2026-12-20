<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import { useFeedbackReactions } from '../composables/useFeedbackReactions'

const props = defineProps<{ postPublicId: string; owner: string | null; locked: boolean }>()
const emit = defineEmits<{ contribute: [] }>()

const {
  reactions,
  readError,
  writeError,
  reacting,
  uncertain,
  explain,
  expired,
  loadReactions,
  react,
  signIn,
} = useFeedbackReactions(props)
</script>
<template>
  <section class="reactions" aria-label="Reactions">
    <div class="actions">
      <template v-if="reactions">
        <Button
          variant="quiet"
          :aria-pressed="reactions.mine === 'agree'"
          :busy="reacting"
          :disabled="!owner || locked || uncertain"
          @click="react('agree')"
        >
          <Icon name="agree" />
          Agree
          <span>{{ reactions.agree }}</span>
        </Button>
        <Button
          variant="quiet"
          :aria-pressed="reactions.mine === 'disagree'"
          :busy="reacting"
          :disabled="!owner || locked || uncertain"
          @click="react('disagree')"
        >
          <Icon name="disagree" />
          Disagree
          <span>{{ reactions.disagree }}</span>
        </Button>
      </template>
      <slot />
    </div>
    <Notice v-if="readError" role="alert">
      {{ readError }}
      <Button variant="quiet" @click="loadReactions">Reload reactions</Button>
    </Notice>
    <Notice v-if="writeError" role="alert">{{ writeError }}</Notice>
    <Button v-if="expired" variant="quiet" @click="signIn">Sign in again</Button>
    <p v-if="explain && owner && !locked" class="invitation">
      Want to expand on that?
      <Button variant="quiet" @click="emit('contribute')">Add a comment</Button>
    </p>
  </section>
</template>
<style scoped>
.reactions {
  margin-top: 1rem;
  font-size: 0.85rem;
}
.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
}
.actions [aria-pressed='true'] {
  color: var(--color-text);
  box-shadow: inset 0 -2px var(--color-text-muted);
  font-weight: var(--font-weight-semibold);
}
.reactions p {
  margin: 0.5rem 0 0;
}
.invitation {
  color: var(--color-text-muted);
}
</style>
