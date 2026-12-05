<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'

const props = defineProps<{
  label: string
  options: {
    value: string
    label: string
    description?: string
    group?: string
    disabled?: boolean
  }[]
  disabled?: boolean
  error?: string
  searchable?: boolean
  compact?: boolean
  collapsible?: boolean
}>()
const model = defineModel<string>({ required: true })
const id = useId()
const search = ref('')
const expandedGroups = ref(new Set<string>())
const collapsedSearchGroups = ref(new Set<string>())
watch(search, () => collapsedSearchGroups.value.clear())
watch(
  () => props.options.find((option) => option.value === model.value)?.group,
  (group) => {
    if (group) expandedGroups.value.add(group)
  },
  { immediate: true },
)

function isExpanded(group: string) {
  return (
    !props.collapsible ||
    !group ||
    (search.value ? !collapsedSearchGroups.value.has(group) : expandedGroups.value.has(group))
  )
}
function toggleGroup(group: string) {
  const groups = search.value ? collapsedSearchGroups.value : expandedGroups.value
  if (groups.has(group)) groups.delete(group)
  else groups.add(group)
}
const groupElement = ref<HTMLFieldSetElement | null>(null)
defineExpose({
  async focus() {
    const element = groupElement.value
    const input =
      element?.querySelector<HTMLInputElement>('input[type=radio]:checked') ??
      element?.querySelector<HTMLInputElement>('input[type=radio]:not(:disabled)')
    if (input) {
      search.value = ''
      const group = props.options.find((option) => option.value === input.value)?.group
      if (group) expandedGroups.value.add(group)
      await nextTick()
      input.focus()
    }
  },
})
const visible = computed(() =>
  props.options.filter((option) =>
    `${option.label} ${option.description ?? ''} ${option.group ?? ''}`
      .toLowerCase()
      .includes(search.value.toLowerCase()),
  ),
)
async function select(value: string) {
  model.value = value
  await nextTick()
  // A controlled parent can defer a selection until the user confirms discarding input.
  for (const input of groupElement.value?.querySelectorAll<HTMLInputElement>('input[type=radio]') ??
    []) {
    input.checked = input.value === model.value
  }
}
const selectedOption = computed(() => props.options.find((option) => option.value === model.value))
const groups = computed(() => [...new Set(visible.value.map((option) => option.group ?? ''))])
</script>

<template>
  <fieldset
    ref="groupElement"
    :class="{ compact }"
    :disabled="disabled"
    :aria-describedby="error ? `${id}-error` : undefined"
  >
    <legend>{{ label }}</legend>
    <div :class="{ options: searchable }">
      <label v-if="searchable" class="search">
        Search choices
        <input v-model="search" type="search" />
      </label>
      <div v-for="(group, index) in groups" :key="group" class="group">
        <h3 v-if="group">
          <button
            v-if="collapsible"
            type="button"
            class="group-toggle"
            :aria-expanded="isExpanded(group)"
            :aria-controls="`${id}-group-${index}`"
            @click="toggleGroup(group)"
          >
            <span aria-hidden="true">{{ isExpanded(group) ? '▾' : '▸' }}</span>
            {{ group }}
          </button>
          <template v-else>{{ group }}</template>
        </h3>
        <div :id="`${id}-group-${index}`" v-show="isExpanded(group)" class="choices">
          <label
            v-for="option in visible.filter((item) => (item.group ?? '') === group)"
            :key="option.value"
            class="choice"
          >
            <input
              :checked="model === option.value"
              @change="select(option.value)"
              type="radio"
              :name="id"
              :value="option.value"
              :disabled="option.disabled"
              :aria-invalid="!!error"
              :aria-labelledby="`${id}-${option.value}-label`"
              :aria-describedby="
                option.description && (!compact || model === option.value)
                  ? `${id}-${option.value}-description`
                  : undefined
              "
            />
            <span>
              <strong :id="`${id}-${option.value}-label`">{{ option.label }}</strong>
              <small
                v-if="option.description && !compact"
                :id="`${id}-${option.value}-description`"
              >
                {{ option.description }}
              </small>
            </span>
          </label>
        </div>
      </div>
    </div>
    <p
      v-if="compact && selectedOption?.description"
      :id="`${id}-${selectedOption.value}-description`"
      class="selection-help"
    >
      {{ selectedOption.description }}
    </p>
    <p v-if="!visible.length" role="status">No matching choices.</p>
    <p v-if="error" :id="`${id}-error`" class="field-error">{{ error }}</p>
  </fieldset>
</template>

<style scoped>
fieldset {
  min-width: 0;
  border: 0;
  padding: 0;
  margin: 0;
}
legend {
  font-weight: var(--font-weight-bold);
  margin-bottom: var(--space-3);
}
.options {
  border: 1px solid var(--color-control-border);
  border-radius: var(--radius-sm);
  max-height: 24rem;
  overflow-y: auto;
  padding: var(--space-2);
  scrollbar-gutter: stable;
}
.group {
  margin-block: var(--space-3);
}
h3 {
  font-family: var(--font-body);
  font-size: 0.9rem;
  color: var(--color-accent);
}
.group-toggle {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  padding: var(--space-2);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.choice {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  margin-block: var(--space-2);
  cursor: pointer;
}
.choice:has(input:checked) {
  border-color: var(--color-accent);
}
.choice:has(input:focus-visible) {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}
.choice input {
  flex: 0 0 auto;
  margin-top: 0.3rem;
}
small {
  display: block;
  color: var(--color-text-muted);
  font-weight: normal;
}
.compact .choices {
  display: grid;
  grid-template-columns: repeat(
    auto-fit,
    minmax(min(100%, max(190px, calc((100% - 2 * var(--space-2)) / 3))), 1fr)
  );
  gap: var(--space-2);
  margin-block: 0;
}
.compact .group {
  margin-block: 0;
}
.compact .choice {
  margin: 0;
  align-items: center;
}
.compact .choice input {
  margin-top: 0;
}
.selection-help {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
}
.search {
  display: grid;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
}
</style>
