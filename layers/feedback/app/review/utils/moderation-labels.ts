export const moderationActionOptions = [
  ['post.locked', 'Lock feedback'],
  ['post.unlocked', 'Unlock feedback'],
  ['post.archived', 'Delete feedback'],
  ['comment.archived', 'Delete contribution'],
  ['reaction.archived', 'Hide reaction'],
  ['official_response.archived', 'Hide official response'],
  ['user.timed_out', 'Timeout'],
  ['user.timeout_changed', 'Change timeout'],
  ['user.timeout_removed', 'Remove timeout'],
  ['user.banned', 'Ban'],
  ['user.unbanned', 'Unban'],
  ['user.contributions_hidden', 'Hide all contributions'],
] as const

export function moderationEventLabel(value: string) {
  return (
    moderationActionOptions.find(([key]) => key === value)?.[1] ?? value.replaceAll(/[._-]/g, ' ')
  )
}
