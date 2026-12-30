export function hasVisited() {
  try {
    return document.cookie.split(';').some((entry) => entry.trim() === 'opine-visited=true')
  } catch {
    return false
  }
}

export function recordVisit() {
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `opine-visited=true; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
  } catch {
    // Browsing still works when the browser cannot remember the visit.
  }
}
