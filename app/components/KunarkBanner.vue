<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

// Temporary event banner. December Pacific time is PST (UTC−08:00).
const startsAt = Date.parse('2026-12-08T06:00:00-08:00')
const endsAt = startsAt + 5 * 60 * 60 * 1000
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined

const message = computed(() => {
  if (now.value >= endsAt) return 'Definitely! Probably?'
  if (now.value >= startsAt) return 'Maybe?'
  return 'Are we Kunark yet?'
})

const countdown = computed(() => {
  const seconds = Math.max(0, Math.ceil((startsAt - now.value) / 1000))
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds % 60).padStart(2, '0')}s`
})

onMounted(() => {
  timer = setInterval(() => {
    // Recalculate from wall time so sleeping/background tabs catch up.
    now.value = Date.now()
  }, 1000)
})

onUnmounted(() => clearInterval(timer))
</script>

<template>
  <aside class="kunark-banner" aria-label="Kunark countdown">
    <strong role="status">{{ message }}</strong>
    <span
      v-if="now < startsAt"
      class="countdown"
      role="timer"
      aria-label="Time until server downtime"
    >
      {{ countdown }}
    </span>
  </aside>
</template>

<style scoped>
.kunark-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px 20px;
  padding: 10px 20px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-selected-background);
  color: var(--color-accent);
  text-align: center;
}
.kunark-banner strong {
  font-family: var(--font-heading);
}
.countdown {
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
