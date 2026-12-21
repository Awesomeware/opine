// Keep unknown API requests out of the application's SPA fallback.
export default defineEventHandler(() => {
  throw createError({ statusCode: 404, statusMessage: 'API route not found.' })
})
