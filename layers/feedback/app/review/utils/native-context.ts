/** Keep browser link, editing and text-selection context menus available. */
export function preservesNativeContext(event: MouseEvent) {
  return (
    (event.target instanceof Element &&
      Boolean(event.target.closest('a, button, input, textarea, select, [contenteditable]'))) ||
    window.getSelection()?.isCollapsed === false
  )
}
