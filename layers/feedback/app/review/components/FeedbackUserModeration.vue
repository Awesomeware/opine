<script setup lang="ts">
import Notice from '../../../../ui/app/components/Notice.vue'
import { nextTick, ref, useId } from 'vue'
import Menu from '../../../../ui/app/components/Menu.vue'
import MenuItem from '../../../../ui/app/components/MenuItem.vue'
import Button from '../../../../ui/app/components/Button.vue'
import Icon from '../../../../ui/app/components/Icon.vue'
import type {
  ModerationInput,
  ModerationTarget,
  ModerationResult,
  ModerationEventsPage,
} from '../../../shared/review/moderation-contracts'
import { useRequestScope } from '../../composables/useRequestScope'
import { feedbackFailure, feedbackWriteError } from '../../api/errors'

const props = defineProps<{ userId?: string; commentId?: string; postId?: string; name: string }>()
const emit = defineEmits<{ changed: [result: ModerationResult] }>()
const id = useId()
const scope = useRequestScope()
const trigger = ref<HTMLButtonElement | null>(null)
const noteInput = ref<HTMLTextAreaElement | null>(null)
const target = ref<ModerationTarget | null>(null)
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const message = ref('')
const options = ref(false)
const note = ref('')
const days = ref<number | ''>('')
const uncertain = ref(false)
const recoveryUserId = ref('')
const recentEvents = ref<ModerationEventsPage | null>(null)
const deleteAlongside = ref(false)
const hideAll = ref(false)
const banDialog = ref<HTMLDialogElement | null>(null)

async function loadTarget() {
  if (uncertain.value) return
  const current = scope.startRequest()
  loading.value = true
  target.value = null
  error.value = ''
  try {
    const path = props.commentId
      ? `/api/feedback/moderation/comments/${encodeURIComponent(props.commentId)}/target`
      : `/api/feedback/moderation/users/${encodeURIComponent(props.userId ?? '')}`
    const result = await $fetch<ModerationTarget>(path)
    if (current()) target.value = result
  } catch (failure) {
    if (current()) error.value = feedbackWriteError(failure)
  } finally {
    if (current()) loading.value = false
  }
}

function expiryPreview(value: number) {
  return new Date(Date.now() + value * 86_400_000).toLocaleString()
}

async function recover() {
  if (busy.value || !recoveryUserId.value) return
  const current = scope.startRequest()
  busy.value = true
  error.value = ''
  try {
    const [state, history] = await Promise.all([
      $fetch<ModerationTarget>(
        `/api/feedback/moderation/users/${encodeURIComponent(recoveryUserId.value)}`,
      ),
      $fetch<ModerationEventsPage>('/api/feedback/moderation/events', {
        query: { targetUserId: recoveryUserId.value, limit: 10 },
      }),
    ])
    if (!current()) return
    target.value = state
    recentEvents.value = history
    uncertain.value = false
    message.value =
      'Current account status and recent history loaded. Check whether your action already succeeded before choosing another action.'
  } catch (failure) {
    if (current()) error.value = feedbackWriteError(failure)
  } finally {
    if (current()) busy.value = false
  }
}

function loadFromKeyboard(event: KeyboardEvent) {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') void loadTarget()
}

function open() {
  trigger.value?.click()
}

async function showOptions() {
  options.value = true
  await nextTick()
  noteInput.value?.focus()
}

function closeOptions() {
  options.value = false
  trigger.value?.focus()
}

function confirmBan() {
  hideAll.value = false
  banDialog.value?.showModal()
}

async function act(action: ModerationInput['action'], timeoutDays?: number) {
  if (!target.value || busy.value || uncertain.value) return
  recoveryUserId.value = target.value.userId
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    const result = await $fetch<ModerationResult>('/api/feedback/moderation/actions', {
      method: 'POST',
      retry: 0,
      body: {
        targetUserId: target.value.userId,
        expectedVersion: target.value.version,
        action,
        postId: props.postId,
        commentId:
          action === 'delete' ||
          ((action === 'timeout' || action === 'ban') && deleteAlongside.value)
            ? props.commentId
            : undefined,
        days: timeoutDays,
        hideAll: action === 'ban' ? hideAll.value : undefined,
        note: note.value || undefined,
      } satisfies ModerationInput,
    })
    if (!scope.isActive()) return
    banDialog.value?.close()
    note.value = ''
    deleteAlongside.value = false
    message.value = 'Moderation action saved.'
    emit('changed', result)
    await loadTarget()
  } catch (failure) {
    if (!scope.isActive()) return
    if (feedbackFailure(failure).status === 409) {
      banDialog.value?.close()
      await loadTarget()
      error.value = 'This account changed. Review its current status before trying again.'
    } else {
      error.value = feedbackWriteError(failure)
      const status = feedbackFailure(failure).status
      if (!status || status >= 500) {
        uncertain.value = true
        banDialog.value?.close()
        error.value =
          'The action may have succeeded. Reload account status and recent history before choosing another action. Your note is preserved.'
      }
    }
  } finally {
    if (scope.isActive()) busy.value = false
  }
}

defineExpose({ open })
</script>

<template>
  <div class="user-moderation">
    <Menu :label="`Moderate ${name}`">
      <template #trigger="{ props: triggerProps }">
        <button
          ref="trigger"
          v-bind="triggerProps"
          class="moderation-trigger"
          :aria-label="`Moderate ${name}`"
          @click="loadTarget"
          @keydown="loadFromKeyboard"
        >
          <Icon name="ellipsis" />
        </button>
      </template>
      <MenuItem :disabled="!target || busy || uncertain" @select="showOptions">
        {{ loading ? 'Loading moderation options…' : 'Add private note / options' }}
      </MenuItem>
      <MenuItem v-if="commentId" :disabled="!target || busy || uncertain" @select="act('delete')">
        Delete contribution
      </MenuItem>
      <template v-if="target && !target.protected">
        <template v-if="target.restriction?.kind !== 'ban'">
          <MenuItem :disabled="busy || uncertain" @select="act('timeout', 1)">
            Timeout for 1 day
            <small aria-hidden="true">Until {{ expiryPreview(1) }}</small>
          </MenuItem>
          <MenuItem :disabled="busy || uncertain" @select="act('timeout', 3)">
            Timeout for 3 days
            <small aria-hidden="true">Until {{ expiryPreview(3) }}</small>
          </MenuItem>
          <MenuItem :disabled="busy || uncertain" @select="act('timeout', 7)">
            Timeout for 7 days
            <small aria-hidden="true">Until {{ expiryPreview(7) }}</small>
          </MenuItem>
          <MenuItem :disabled="busy || uncertain" @select="act('timeout', 30)">
            Timeout for 30 days
            <small aria-hidden="true">Until {{ expiryPreview(30) }}</small>
          </MenuItem>
          <MenuItem :disabled="busy || uncertain" @select="showOptions">Custom timeout…</MenuItem>
        </template>
        <MenuItem
          v-if="target.restriction?.kind === 'timeout'"
          :disabled="busy || uncertain"
          @select="act('remove-timeout')"
        >
          Remove timeout
        </MenuItem>
        <MenuItem
          v-if="target.restriction?.kind === 'ban'"
          :disabled="busy || uncertain"
          @select="act('unban')"
        >
          Unban user
        </MenuItem>
        <MenuItem :disabled="busy || uncertain" @select="confirmBan">
          {{
            target.restriction?.kind === 'ban'
              ? 'Hide banned user contributions…'
              : 'Permanently ban…'
          }}
        </MenuItem>
      </template>
      <MenuItem v-if="target?.protected" disabled>Staff accounts cannot be restricted</MenuItem>
    </Menu>
    <section v-if="options" class="moderation-options" :aria-labelledby="`${id}-heading`">
      <h3 :id="`${id}-heading`">Moderate {{ name }}</h3>
      <p v-if="target" class="account-reference">Account {{ target.userId }}</p>
      <p v-if="target?.restriction">
        {{
          target.restriction.kind === 'ban'
            ? 'Permanently banned'
            : `Timed out until ${new Date(target.restriction.expiresAt!).toLocaleString()}`
        }}
      </p>
      <label :for="`${id}-note`">Private moderator note (optional)</label>
      <textarea
        :id="`${id}-note`"
        ref="noteInput"
        v-model="note"
        maxlength="2000"
        rows="2"
        :disabled="busy || uncertain"
      />
      <label v-if="commentId && !target?.protected">
        <input v-model="deleteAlongside" type="checkbox" :disabled="busy || uncertain" />
        Also delete this contribution when restricting this user
      </label>
      <form
        v-if="target && !target.protected && target.restriction?.kind !== 'ban'"
        class="actions"
        @submit.prevent="act('timeout', Number(days))"
      >
        <label :for="`${id}-days`">Timeout days</label>
        <input
          :id="`${id}-days`"
          v-model.number="days"
          type="number"
          min="1"
          max="365"
          required
          :disabled="busy || uncertain"
        />
        <p v-if="days" class="field-help">Expires {{ expiryPreview(Number(days)) }}</p>
        <Button type="submit" :disabled="busy || uncertain">Apply timeout</Button>
        <Button :disabled="busy || uncertain" @click="confirmBan">Permanently ban…</Button>
      </form>
      <div class="actions">
        <Button v-if="commentId" :disabled="busy || uncertain" @click="act('delete')">
          Delete contribution
        </Button>
        <Button :disabled="busy || uncertain" variant="quiet" @click="closeOptions">
          Close options
        </Button>
      </div>
    </section>
    <Notice v-if="error" role="alert">{{ error }}</Notice>
    <p v-if="message" role="status">{{ message }}</p>
    <Button v-if="uncertain" :disabled="busy" :busy="busy" @click="recover">
      Reload status and recent history
    </Button>
    <section v-if="recentEvents" aria-label="Recovered moderation history">
      <p v-if="target">
        Current account: {{ target.name }} · {{ target.restriction?.kind ?? 'Unrestricted' }}
      </p>
      <ul>
        <li v-for="event in recentEvents.items" :key="event.id">
          {{ event.eventType }} · {{ new Date(event.createdAt).toLocaleString() }}
          <template v-if="event.details.note">· {{ event.details.note }}</template>
        </li>
      </ul>
      <p v-if="!recentEvents.items.length">No recent moderation actions for this account.</p>
    </section>
    <dialog
      ref="banDialog"
      :aria-labelledby="`${id}-ban`"
      @close="trigger?.focus()"
      @cancel="busy && $event.preventDefault()"
    >
      <h2 :id="`${id}-ban`">Permanently ban {{ name }}?</h2>
      <p v-if="target" class="account-reference">Account {{ target.userId }}</p>
      <p>They will no longer be able to contribute. They can still read feedback.</p>
      <label>
        <input v-model="hideAll" type="checkbox" :disabled="busy || uncertain" />
        Also hide all user contributions on Opine
      </label>
      <p v-if="hideAll">
        Their posts, comments, opinions, reactions and official responses will be archived. Hiding
        their posts also hides the entire threads, including other people's replies. Unbanning does
        not restore content.
      </p>
      <label :for="`${id}-ban-note`">Private moderator note (optional)</label>
      <textarea
        :id="`${id}-ban-note`"
        v-model="note"
        maxlength="2000"
        rows="2"
        :disabled="busy || uncertain"
      />
      <Notice v-if="error" role="alert">{{ error }}</Notice>
      <div class="actions">
        <Button :busy="busy" :disabled="busy || uncertain" @click="act('ban')">
          Confirm permanent ban
        </Button>
        <Button :disabled="busy || uncertain" variant="quiet" @click="banDialog?.close()">
          Cancel
        </Button>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.account-reference {
  overflow-wrap: anywhere;
  color: var(--color-text-muted);
}
.moderation-trigger {
  display: inline-flex;
  align-items: center;
  padding: 0.4rem;
  border: 0;
  background: transparent;
  color: var(--color-text);
  cursor: pointer;
}
.moderation-options {
  padding: 1rem;
  margin-block: 0.5rem;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.75rem;
}
.actions input {
  width: 5rem;
}
label {
  display: block;
  margin-block: 0.75rem 0.25rem;
}
dialog {
  max-width: min(36rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  overflow: auto;
  padding: 1.5rem;
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-control-border);
  border-radius: var(--radius-panel);
}
dialog::backdrop {
  background: #0008;
}
</style>
