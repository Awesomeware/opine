<script setup lang="ts">
import { computed } from 'vue'
const props = withDefaults(
  defineProps<{
    label: string
    bars: { key: string; label: string; value: number; description: string }[]
    selected?: string
    interactive?: boolean
  }>(),
  { interactive: true },
)
defineEmits<{ select: [key: string] }>()
const maximum = computed(() =>
  Math.max(2, 2 * Math.ceil(Math.max(0, ...props.bars.map((bar) => bar.value)) / 2)),
)
</script>
<template>
  <div class="chart" role="group" :aria-label="label">
    <div class="axis" aria-hidden="true">
      <span>{{ maximum }}</span>
      <span>{{ Math.round(maximum / 2) }}</span>
      <span>0</span>
    </div>
    <div class="bars">
      <component
        :is="interactive ? 'button' : 'div'"
        v-for="bar in bars"
        :key="bar.key"
        :type="interactive ? 'button' : undefined"
        :role="interactive ? undefined : 'img'"
        class="bar-button"
        :data-chart-key="bar.key"
        :aria-label="bar.description"
        :aria-pressed="interactive ? selected === bar.key : undefined"
        @click="interactive && $emit('select', bar.key)"
      >
        <span class="plot">
          <span class="bar-value">{{ bar.value }}</span>
          <span class="bar" :style="{ height: `${(bar.value / maximum) * 100}px` }" />
        </span>
        <span class="bar-label">{{ bar.label }}</span>
      </component>
    </div>
  </div>
</template>
<style scoped>
.chart {
  display: flex;
  gap: 20px;
  padding-top: 16px;
  margin-top: 8px;
}
.axis {
  width: 22px;
  position: relative;
  font-size: 12px;
  color: var(--color-text-muted);
  height: 100px;
  margin-top: 26px;
}
.axis span {
  position: absolute;
  transform: translateY(-50%);
}
.axis span:first-child {
  top: 0;
}
.axis span:nth-child(2) {
  top: 50%;
}
.axis span:last-child {
  top: 100%;
}
.bars {
  flex: 1;
  display: flex;
  justify-content: space-around;
  gap: 22px;
  min-width: 0;
  overflow-x: auto;
  padding: 3px 3px 8px;
}
.bar-button {
  flex: 1 0 64px;
  max-width: 130px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  background: transparent;
  color: var(--color-text);
  border: 0;
  padding: 0;
  min-width: 0;
  cursor: default;
  font: inherit;
}
.plot {
  height: 126px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  border-bottom: 1px solid var(--color-border);
}
.bar {
  width: 55%;
  background: var(--color-accent);
  min-height: 2px;
  border-radius: 2px 2px 0 0;
}
button.bar-button {
  cursor: pointer;
}
button.bar-button:hover .bar,
.bar-button[aria-pressed='true'] .bar {
  background: var(--color-text);
}
.bar-value {
  font-size: 13px;
}
.bar-label {
  font-size: 12px;
  color: var(--color-text-muted);
  margin-top: 5px;
  min-height: 21px;
  overflow-wrap: anywhere;
}
@media (max-width: 540px) {
  .chart {
    gap: 8px;
  }
  .bars {
    gap: 6px;
  }
  .bar {
    width: 70%;
  }
}
</style>
