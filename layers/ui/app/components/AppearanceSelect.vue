<script setup lang="ts">
import { useId } from 'vue'

const preference = defineModel<'system' | 'light' | 'dark'>({ required: true })
const id = useId()
</script>

<template>
  <div class="appearance-select">
    <label :for="id">Appearance</label>
    <select :id="id" v-model="preference">
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
  </div>
</template>

<style scoped>
.appearance-select {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8rem;
}
label {
  margin: 0;
  color: var(--color-text-muted);
  font-weight: var(--font-weight-normal);
}
select {
  width: auto;
  min-height: 36px;
  padding: 6px 26px 6px 8px;
  font-size: inherit;
}
</style>
