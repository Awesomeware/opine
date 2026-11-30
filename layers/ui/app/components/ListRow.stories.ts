import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Badge from './Badge.vue'
import Checkbox from './Checkbox.vue'
import Menu from './Menu.vue'
import MenuItem from './MenuItem.vue'
import MenuSeparator from './MenuSeparator.vue'
import ListPanel from './ListPanel.vue'
import ListRow from './ListRow.vue'

const meta = {
  title: 'UI/ListRow',
  component: ListRow,
  args: { selected: false },
  render: (args) => ({
    components: { Badge, Checkbox, ListPanel, ListRow, Menu, MenuItem, MenuSeparator },
    setup() {
      const selected = ref(args.selected)
      const state = ref('Needs action')
      return { selected, state }
    },
    template: `
      <ListPanel title="Suggestions">
        <ListRow :selected="selected">
          <template #selection>
            <Checkbox v-model="selected" hide-label label="Select: Make shared calendars easier to find" />
          </template>
          <template #title><a href="#calendar">Make shared calendars easier to find</a></template>
          <template #badges><Badge v-if="state" :tone="state === 'Resolved' ? 'complete' : 'review'">{{ state }}</Badge></template>
          <template #metadata>
            <Badge shape="pill">Navigation</Badge><span>Alex · 18 Nov 2026</span><span>3 new comments</span>
          </template>
          <template #actions>
            <Menu label="Actions for calendar suggestion">
              <MenuItem @select="state = 'Needs action'">Mark needs action</MenuItem>
              <MenuItem @select="state = 'Resolved'">Mark resolved</MenuItem>
              <MenuSeparator />
              <MenuItem @select="state = ''">Clear state</MenuItem>
            </Menu>
          </template>
        </ListRow>
      </ListPanel>
    `,
  }),
} satisfies Meta<typeof ListRow>
export default meta

type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Selected: Story = { args: { selected: true } }
export const Narrow: Story = {
  decorators: [() => ({ template: '<div style="max-width: 320px"><story /></div>' })],
}
export const Minimal: Story = {
  render: () => ({
    components: { ListPanel, ListRow },
    template: `
      <ListPanel title="Documents">
        <ListRow><template #title><a href="#guide">Getting started</a></template></ListRow>
      </ListPanel>
    `,
  }),
}
