import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import PeriodBarChart from './PeriodBarChart.vue'
const meta = {
  title: 'UI/PeriodBarChart',
  component: PeriodBarChart,
  args: {
    label: 'Bug reports by week',
    bars: [4, 5, 6, 5, 8, 7, 10, 9].map((value, index) => ({
      key: String(index),
      label: `Oct ${5 + index * 7}`,
      value,
      description: `Week ${index + 1}: ${value} bug reports`,
    })),
  },
} satisfies Meta<typeof PeriodBarChart>
export default meta
export const Default: StoryObj<typeof meta> = {
  render: (args) => ({
    components: { PeriodBarChart },
    setup() {
      const selected = ref<string>()
      return { args, selected }
    },
    template: '<PeriodBarChart v-bind="args" :selected="selected" @select="selected = $event" />',
  }),
}
export const Zero: StoryObj<typeof meta> = {
  args: {
    bars: meta.args.bars.map((bar) => ({
      ...bar,
      value: 0,
      description: `${bar.label}: 0 bug reports`,
    })),
  },
}
