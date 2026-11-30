<script setup lang="ts">
import { ref } from 'vue'

defineOptions({ inheritAttrs: false })

withDefaults(
  defineProps<{
    label: string
    hideLabel?: boolean
    indeterminate?: boolean
    disabled?: boolean
  }>(),
  { hideLabel: false, indeterminate: false, disabled: false },
)

const checked = defineModel<boolean>({ default: false })
const element = ref<HTMLInputElement | null>(null)

defineExpose({ focus: () => element.value?.focus() })
</script>

<template>
  <label class="checkbox" :class="{ 'checkbox-disabled': disabled }">
    <input
      ref="element"
      v-model="checked"
      v-bind="$attrs"
      type="checkbox"
      :indeterminate="indeterminate"
      :disabled="disabled"
    />
    <span :class="{ 'checkbox-hidden-label': hideLabel }">{{ label }}</span>
  </label>
</template>

<style scoped>
.checkbox {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 36px;
  min-height: 36px;
  padding: 8px;
  border-radius: var(--radius-control);
  cursor: pointer;
  line-height: 1.4;
}
.checkbox input {
  flex-shrink: 0;
  cursor: inherit;
}
.checkbox-disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.checkbox-hidden-label {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
</style>
