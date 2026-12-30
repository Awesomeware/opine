<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    value: number
    total?: number
    note?: string
    actionable?: boolean
  }>(),
  { actionable: false },
)
defineEmits<{ select: [] }>()
</script>
<template>
  <component
    :is="actionable ? 'button' : 'div'"
    :type="actionable ? 'button' : undefined"
    class="metric"
    :class="{ actionable }"
    @click="actionable && $emit('select')"
  >
    <span class="label">{{ label }}</span>
    <span class="value">
      {{ value.toLocaleString('en-US') }}
      <small v-if="total !== undefined">/ {{ total.toLocaleString('en-US') }}</small>
    </span>
    <span v-if="note" class="note">{{ note }}</span>
  </component>
</template>
<style scoped>
.metric {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  color: var(--color-text);
  border: 0;
  background: none;
  text-align: left;
  padding: 0;
  font: inherit;
}
.label,
.note {
  display: block;
  color: var(--color-text-muted);
  font-size: 14px;
}
.value {
  display: block;
  font-size: 38px;
  font-weight: 600;
  line-height: 1.2;
  margin: 4px 0;
}
.value small {
  font-size: 17px;
  font-weight: 400;
  color: var(--color-text-muted);
}
.note {
  font-size: 13px;
}
.actionable {
  cursor: pointer;
}
.actionable:hover .value {
  color: var(--color-accent);
}
</style>
