<script setup lang="ts">
import type { ModerationOverview } from '../../../shared/review/moderation-contracts'
defineProps<{ users: ModerationOverview['users']; sort: 'actions' | 'timeouts' | 'bans' }>()
const emit = defineEmits<{
  sort: [metric: 'actions' | 'timeouts' | 'bans']
  drilldown: [user: ModerationOverview['users'][number]]
  contextmenu: [event: MouseEvent, userId: string]
}>()
</script>

<template>
  <div class="table-scroll" role="region" aria-label="Moderated users" tabindex="0">
    <table>
      <thead>
        <tr>
          <th scope="col">User</th>
          <th scope="col">Status</th>
          <th
            v-for="metric in ['actions', 'timeouts', 'bans'] as const"
            :key="metric"
            scope="col"
            class="number"
            :aria-sort="sort === metric ? 'descending' : 'none'"
          >
            <button type="button" class="sort-button" @click="emit('sort', metric)">
              {{ metric === 'actions' ? 'Actions' : metric === 'timeouts' ? 'Timeouts' : 'Bans' }}
              <span v-if="sort === metric" aria-hidden="true">↓</span>
            </button>
          </th>
          <th scope="col"><span class="sr-only">Moderation menu</span></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="user in users"
          :key="user.userId"
          @contextmenu="emit('contextmenu', $event, user.userId)"
        >
          <th scope="row" class="identity">
            <strong>{{ user.name }}</strong>
            <small :title="`Account ${user.userId}`">{{ user.userId }}</small>
          </th>
          <td>
            <span :class="['status', user.restriction?.kind]">
              {{
                user.restriction?.kind === 'ban'
                  ? 'Banned'
                  : user.restriction?.kind === 'timeout'
                    ? 'Timed out'
                    : 'Unrestricted'
              }}
            </span>
            <small
              v-if="user.restriction?.expiresAt"
              :title="new Date(user.restriction.expiresAt).toLocaleString()"
            >
              Until {{ new Date(user.restriction.expiresAt).toLocaleDateString() }}
            </small>
          </td>
          <td class="number">
            <button
              type="button"
              class="count-link"
              :aria-label="`${user.totalActions} actions for ${user.name}`"
              @click="emit('drilldown', user)"
            >
              {{ user.totalActions.toLocaleString() }}
            </button>
          </td>
          <td class="number">{{ user.timeoutCount.toLocaleString() }}</td>
          <td class="number">{{ user.banCount.toLocaleString() }}</td>
          <td class="menu-cell">
            <slot name="menu" :user="user" />
          </td>
        </tr>
        <tr v-if="!users.length">
          <td colspan="6" class="empty">No matching users.</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./moderation-table.css" />
