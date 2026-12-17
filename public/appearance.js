// Run synchronously in the head, before styles and the SPA paint.
;(function () {
  var preference = 'system'
  try {
    var cookie = document.cookie.split('; ').find(function (entry) {
      return entry.startsWith('opine-appearance=')
    })
    var value = cookie && cookie.slice('opine-appearance='.length)
    if (value === 'light' || value === 'dark') preference = value
  } catch {
    // Restricted cookie access must not prevent the application from loading.
  }
  document.documentElement.dataset.appearance = preference
  document.documentElement.style.colorScheme = preference === 'system' ? 'light dark' : preference
})()
