import type { Meta, StoryObj } from '@storybook/vue3-vite'
import MetricSummary from './MetricSummary.vue'
const meta = {
  title: 'UI/MetricSummary',
  component: MetricSummary,
  args: { label: 'Feedback posts', value: 160, note: 'Submitted in this period', actionable: true },
} satisfies Meta<typeof MetricSummary>
export default meta
export const Default: StoryObj<typeof meta> = {}
export const Coverage: StoryObj<typeof meta> = {
  args: {
    label: 'Posts with a named subject',
    value: 150,
    total: 160,
    note: 'A zone, item, class or ability',
    actionable: false,
  },
}
