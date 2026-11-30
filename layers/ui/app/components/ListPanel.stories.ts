import { computed, nextTick, ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Badge from './Badge.vue'
import Button from './Button.vue'
import Checkbox from './Checkbox.vue'
import Menu from './Menu.vue'
import MenuItem from './MenuItem.vue'
import MenuSeparator from './MenuSeparator.vue'
import SelectionToolbar from './SelectionToolbar.vue'
import ListPanel from './ListPanel.vue'
import ListRow from './ListRow.vue'

const meta = {
  title: 'UI/ListPanel',
  component: ListPanel,
  args: { title: 'Team inbox', description: 'Recent suggestions from the team.' },
  render: (args) => ({
    components: { Badge, Button, ListPanel, ListRow },
    setup: () => ({ args }),
    template: `
      <ListPanel v-bind="args">
        <ListRow>
          <template #title><a href="#calendar">Make shared calendars easier to find</a></template>
          <template #badges><Badge tone="review">Needs action</Badge></template>
          <template #metadata><span>Navigation</span><span>Alex · 18 Nov 2026</span></template>
        </ListRow>
        <ListRow>
          <template #title><a href="#shortcuts">Show keyboard shortcuts beside common actions</a></template>
          <template #metadata><span>Accessibility</span><span>Sam · 19 Nov 2026</span></template>
        </ListRow>
        <template #footer><Button variant="quiet">Load more</Button></template>
      </ListPanel>
    `,
  }),
} satisfies Meta<typeof ListPanel>
export default meta

type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Empty: Story = { args: { empty: true } }
export const Loading: Story = { args: { loading: true, empty: true } }
export const Refreshing: Story = { args: { loading: true } }
export const Narrow: Story = {
  decorators: [() => ({ template: '<div style="max-width: 320px"><story /></div>' })],
}

export const Composed: Story = {
  render: () => ({
    components: {
      Badge,
      Button,
      Checkbox,
      ListPanel,
      ListRow,
      Menu,
      MenuItem,
      MenuSeparator,
      SelectionToolbar,
    },
    setup() {
      type State = 'Needs action' | 'Resolved' | null
      const rows = ref<
        Array<{
          id: string
          title: string
          category: string
          author: string
          state: State
          comments: number
        }>
      >([
        {
          id: 'calendar',
          title: 'Make shared calendars easier to find',
          category: 'Navigation',
          author: 'Alex',
          state: 'Needs action',
          comments: 3,
        },
        {
          id: 'shortcuts',
          title: 'Show keyboard shortcuts beside common actions',
          category: 'Accessibility',
          author: 'Sam',
          state: null,
          comments: 0,
        },
        {
          id: 'search',
          title: 'Remember the last search filters',
          category: 'Search',
          author: 'Taylor',
          state: 'Resolved',
          comments: 1,
        },
      ])
      const selectedIds = ref<string[]>([])
      const selectAll = ref<InstanceType<typeof Checkbox> | null>(null)
      const announcement = ref('')
      const allSelected = computed({
        get: () => selectedIds.value.length === rows.value.length,
        set: (checked: boolean) => {
          selectedIds.value = checked ? rows.value.map((row) => row.id) : []
        },
      })
      const partlySelected = computed(() => selectedIds.value.length > 0 && !allSelected.value)

      function selectRow(id: string, checked: boolean) {
        selectedIds.value = checked
          ? [...selectedIds.value, id]
          : selectedIds.value.filter((selected) => selected !== id)
      }

      function markRow(id: string, state: State) {
        const row = rows.value.find((item) => item.id === id)
        if (row) row.state = state
      }

      function markSelected(state: State) {
        for (const id of selectedIds.value) markRow(id, state)
        announcement.value = state
          ? `${selectedIds.value.length} items marked ${state.toLowerCase()}.`
          : `${selectedIds.value.length} item states cleared.`
      }

      async function clearSelection() {
        selectedIds.value = []
        await nextTick()
        selectAll.value?.focus()
      }

      return {
        rows,
        selectedIds,
        selectAll,
        announcement,
        allSelected,
        partlySelected,
        selectRow,
        markRow,
        markSelected,
        clearSelection,
      }
    },
    template: `
      <ListPanel title="Team inbox" description="Suggestions awaiting a closer look.">
        <template #toolbar>
          <Checkbox ref="selectAll" v-model="allSelected" :indeterminate="partlySelected" label="Select all suggestions" />
          <SelectionToolbar v-if="selectedIds.length" :count="selectedIds.length" @clear="clearSelection">
            <template #actions>
              <Button @click="markSelected('Needs action')">Needs action</Button>
              <Button @click="markSelected('Resolved')">Resolve</Button>
              <Button @click="markSelected(null)">Clear state</Button>
            </template>
          </SelectionToolbar>
        </template>
        <ListRow v-for="row in rows" :key="row.id" :selected="selectedIds.includes(row.id)">
          <template #selection>
            <Checkbox :model-value="selectedIds.includes(row.id)" :label="'Select: ' + row.title" hide-label @update:model-value="selectRow(row.id, $event)" />
          </template>
          <template #title><a :href="'#' + row.id">{{ row.title }}</a></template>
          <template #badges><Badge v-if="row.state" :tone="row.state === 'Resolved' ? 'complete' : 'review'">{{ row.state }}</Badge></template>
          <template #metadata>
            <Badge shape="pill">{{ row.category }}</Badge>
            <span>{{ row.author }} · 18 Nov 2026</span>
            <span>{{ row.comments }} new comments</span>
          </template>
          <template #actions>
            <Menu :label="'Actions for ' + row.title">
              <MenuItem @select="markRow(row.id, 'Needs action')">Mark needs action</MenuItem>
              <MenuItem @select="markRow(row.id, 'Resolved')">Mark resolved</MenuItem>
              <MenuSeparator />
              <MenuItem @select="markRow(row.id, null)">Clear state</MenuItem>
            </Menu>
          </template>
        </ListRow>
      </ListPanel>
      <p role="status">{{ announcement }}</p>
    `,
  }),
}
