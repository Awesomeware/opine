<script setup lang="ts">
import { nextTick, ref, useId } from 'vue'
import Button from './Button.vue'

const props = withDefaults(
  defineProps<{ label: string; limit?: number; maxlength?: number; disabled?: boolean }>(),
  { limit: 5, maxlength: 200 },
)
const model = defineModel<string[]>({ required: true })
const id = useId()
const inputs = ref<HTMLInputElement[]>([])
const addButton = ref<InstanceType<typeof Button> | null>(null)
async function add() {
  model.value = [...model.value, '']
  await nextTick()
  inputs.value.at(-1)?.focus()
}
async function remove(index: number) {
  model.value = model.value.filter((_, position) => position !== index)
  await nextTick()
  if (inputs.value.length) {
    inputs.value[Math.min(index, inputs.value.length - 1)]?.focus()
  } else {
    addButton.value?.focus()
  }
}
function update(index: number, event: Event) {
  model.value = model.value.map((value, position) =>
    position === index ? (event.target as HTMLInputElement).value : value,
  )
}
</script>
<template>
  <fieldset :disabled="disabled">
    <legend>{{ label }} (optional)</legend>
    <div v-for="(entry, index) in model" :key="index" class="entry">
      <label :for="`${id}-${index}`">{{ label }} {{ index + 1 }}</label>
      <input
        :id="`${id}-${index}`"
        ref="inputs"
        :value="entry"
        :maxlength="maxlength"
        @input="update(index, $event)"
      />
      <Button type="button" :aria-label="`Remove ${label} ${index + 1}`" @click="remove(index)">
        Remove
      </Button>
    </div>
    <Button v-if="model.length < props.limit" ref="addButton" type="button" @click="add">
      Add {{ label.toLowerCase() }}
    </Button>
    <p class="field-help">Up to {{ limit }} names, entered in your own words.</p>
  </fieldset>
</template>
<style scoped>
fieldset {
  border: 0;
  padding: 0;
  min-width: 0;
}
legend {
  font-weight: var(--font-weight-bold);
  margin-bottom: var(--space-2);
}
.entry {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
  margin-bottom: var(--space-2);
}
.entry label {
  width: 100%;
}
.entry input {
  min-width: 0;
  flex: 1;
}
</style>
