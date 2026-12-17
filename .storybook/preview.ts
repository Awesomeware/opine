import type { Preview } from '@storybook/vue3-vite'
import '../layers/ui/app/assets/css/tokens.css'
import '../layers/ui/app/assets/css/base.css'

const preview: Preview = {
  globalTypes: {
    appearance: {
      description: 'Color scheme',
      toolbar: {
        icon: 'paintbrush',
        dynamicTitle: true,
        items: [
          { value: 'system', title: 'System' },
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
      },
    },
  },
  initialGlobals: { appearance: 'system' },
  decorators: [
    (_, context) => {
      const preference = context.globals.appearance
      document.documentElement.dataset.appearance =
        preference === 'light' || preference === 'dark' ? preference : 'system'
      return { template: '<story />' }
    },
  ],
  parameters: {
    layout: 'padded',
    controls: { expanded: true },
  },
}

export default preview
