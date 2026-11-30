export function changeFollowing(postPublicId: string, body: { following: boolean }) {
  return $fetch<{ id: string }>(`/api/feedback/posts/${postPublicId}/follow`, {
    method: 'PUT',
    body,
    retry: 0,
  })
}
