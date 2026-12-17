import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Brand from './Brand.vue'
import Button from './Button.vue'
import Badge from './Badge.vue'
import Icon from './Icon.vue'
import Notice from './Notice.vue'

const meta = { title: 'UI/Theme' } satisfies Meta
export default meta

export const CopperAquamarine: StoryObj<typeof meta> = {
  render: () => ({
    components: { Brand, Button, Badge, Icon, Notice },
    template: `
      <main style="max-width: 860px; margin: auto; padding: 16px">
        <Brand />
        <h1>A little perspective. A better game.</h1>
        <p>Share an experience, add context, or suggest something worth trying.</p>
        <p style="color: var(--color-text-muted)">Source Sans 3 keeps long feedback easy to read. Source Serif 4 gives headings a warm, editorial voice.</p>
        <div style="display: flex; flex-wrap: wrap; gap: 12px; margin: 24px 0">
          <Button variant="primary">Write feedback</Button>
          <Button>Follow feedback</Button>
          <Button disabled>Unavailable</Button>
          <a href="#reading">Read community feedback</a>
        </div>
        <section id="reading" style="background: var(--color-surface); padding: 24px; border-radius: var(--radius-panel)">
          <h2>Make room for different experiences</h2>
          <p>Keep the atmosphere of the forest when revisiting its rewards. The quiet paths and distant birds are part of what makes exploring feel worthwhile.</p>
          <div style="display: flex; flex-wrap: wrap; gap: 16px; margin-bottom: 20px">
            <span><Icon name="suggestion" illustrated /> Suggestions</span>
            <span><Icon name="book" illustrated /> Context</span>
            <span><Icon name="context" illustrated /> Shared experiences</span>
            <span><Icon name="different-view" illustrated /> Different views</span>
            <span><Icon name="discussion" illustrated /> Discussion</span>
          </div>
          <div style="display: flex; gap: 12px; flex-wrap: wrap">
            <Badge shape="pill">Exploration</Badge>
            <Badge tone="complete">Official response</Badge>
            <Badge tone="review">Needs action</Badge>
          </div>
        </section>
        <div style="display: flex; gap: 12px; margin: 24px 0">
          <Button variant="tab" :aria-pressed="true">Opinions</Button>
          <Button variant="tab" :aria-pressed="false">Discussion</Button>
        </div>
        <div class="field" style="margin-bottom: 24px">
          <label for="theme-feedback">Your feedback</label>
          <textarea id="theme-feedback" rows="3" placeholder="What was your experience?" aria-describedby="theme-help"></textarea>
          <p id="theme-help" class="field-help">Concrete examples help others understand your perspective.</p>
        </div>
        <Notice>Choose a topic before publishing. Your text stays here while you make changes.</Notice>
      </main>
    `,
  }),
}
