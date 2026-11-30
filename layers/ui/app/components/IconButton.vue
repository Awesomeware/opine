<script setup lang="ts">
import { ref } from 'vue'
import Button from './Button.vue'

defineOptions({ inheritAttrs: false })

withDefaults(
  defineProps<{
    label: string
    variant?: 'default' | 'primary' | 'quiet'
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
    busy?: boolean
  }>(),
  { variant: 'quiet', type: 'button', disabled: false, busy: false },
)

const button = ref<InstanceType<typeof Button> | null>(null)

defineExpose({ focus: () => button.value?.focus() })
</script>

<template>
  <Button
    ref="button"
    v-bind="$attrs"
    class="icon-button"
    :variant="variant"
    :type="type"
    :disabled="disabled"
    :busy="busy"
    :aria-label="label"
  >
    <span class="icon-button-content" aria-hidden="true"><slot /></span>
  </Button>
</template>

<style scoped>
.icon-button {
  --ui-button-min-height: 36px;
  --ui-button-padding: 7px;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
}
.icon-button-content {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
</style>
