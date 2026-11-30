import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Button from './Button.vue'
import FilterToolbar from './FilterToolbar.vue'

function renderToolbar(disabled = false) {
  return {
    components: { Button, FilterToolbar },
    setup() {
      const search = ref('')
      const status = ref('')
      const applied = ref('No filters applied')

      function applyFilters() {
        applied.value = `Showing ${status.value || 'all statuses'}${search.value ? ` matching “${search.value}”` : ''}`
      }

      return { search, status, applied, disabled, applyFilters }
    },
    template: `
      <FilterToolbar role="search" aria-label="Example filters" @submit="applyFilters">
        <div class="field field--wide">
          <label for="toolbar-search">Search</label>
          <input id="toolbar-search" v-model="search" type="search" placeholder="Find items…" :disabled="disabled" />
        </div>
        <div class="field">
          <label for="toolbar-status">Status</label>
          <select id="toolbar-status" v-model="status" :disabled="disabled">
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <template #actions>
          <Button type="submit" :disabled="disabled">Apply filters</Button>
        </template>
        <template #help>
          <span>Choose filters, then apply them to update the results.</span>
        </template>
      </FilterToolbar>
      <p role="status" style="margin-top: 16px">{{ applied }}</p>
    `,
  }
}

const meta = {
  title: 'UI/FilterToolbar',
  component: FilterToolbar,
  render: () => renderToolbar(),
} satisfies Meta<typeof FilterToolbar>
export default meta

type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Narrow: Story = {
  decorators: [() => ({ template: '<div style="max-width: 320px"><story /></div>' })],
}
export const Disabled: Story = { render: () => renderToolbar(true) }
