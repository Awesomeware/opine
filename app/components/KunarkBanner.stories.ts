import type { Meta, StoryObj } from '@storybook/vue3-vite'
import KunarkBanner from './KunarkBanner.vue'

const meta = {
  title: 'App/KunarkBanner',
  component: KunarkBanner,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof KunarkBanner>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
