import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Menu from './Menu.vue'
import MenuItem from './MenuItem.vue'
import MenuSeparator from './MenuSeparator.vue'
import Button from './Button.vue'

const meta = {
  title: 'UI/Menu',
  component: Menu,
  args: { label: 'Item actions' },
  render: (args) => ({
    components: { Menu, MenuItem, MenuSeparator, Button },
    setup() {
      const selected = ref('None')
      return { args, selected }
    },
    template: `
      <div style="min-height: 260px">
        <Button>Before menu</Button>
        <Menu v-bind="args">
          <MenuItem @select="selected = 'Rename'">Rename</MenuItem>
          <MenuItem disabled @select="selected = 'Duplicate'">Duplicate</MenuItem>
          <MenuSeparator />
          <MenuItem @select="selected = 'Archive'">Archive</MenuItem>
        </Menu>
        <Button>After menu</Button>
        <p role="status">Selected: {{ selected }}</p>
      </div>`,
  }),
} satisfies Meta<typeof Menu>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const CustomTrigger: Story = {
  render: () => ({
    components: { Menu, MenuItem, MenuSeparator, Button },
    setup() {
      const selected = ref('None')
      const target = ref<InstanceType<typeof Button> | null>(null)
      function edit() {
        selected.value = 'Edit'
        target.value?.focus()
      }
      return { selected, target, edit }
    },
    template: `
      <div style="min-height: 260px">
        <Menu>
          <template #trigger="{ props }"><Button v-bind="props">Choose action</Button></template>
          <MenuItem @select="edit">Edit</MenuItem>
          <MenuSeparator />
          <MenuItem @select="selected = 'Delete'">Delete</MenuItem>
        </Menu>
        <Button ref="target">Editor target</Button>
        <p role="status">Selected: {{ selected }}</p>
      </div>`,
  }),
}
export const ViewportEdge: Story = {
  render: () => ({
    components: { Menu, MenuItem },
    template: `<div style="position: fixed; bottom: 8px; right: 8px; overflow: hidden; width: 36px; height: 36px">
      <Menu label="Edge actions">
        <MenuItem>Rename item</MenuItem><MenuItem>Archive item</MenuItem><MenuItem>Remove item</MenuItem>
      </Menu>
    </div>`,
  }),
}
export const Empty: Story = {
  render: () => ({ components: { Menu }, template: '<Menu label="Empty actions" />' }),
}
export const IndependentMenus: Story = {
  render: () => ({
    components: { Menu, MenuItem },
    template: `<div style="display: flex; gap: 12px; min-height: 240px">
      <Menu label="First item actions"><MenuItem>Rename first</MenuItem></Menu>
      <Menu label="Second item actions"><MenuItem>Rename second</MenuItem></Menu>
    </div>`,
  }),
}
