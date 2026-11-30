import { readBoundedBody } from '../http/body'

export default defineEventHandler(async (event) => {
  if (
    !event.path.startsWith('/api/feedback/') ||
    !['POST', 'PUT', 'PATCH', 'DELETE'].includes(event.method)
  )
    return
  try {
    const body = await readBoundedBody(event.node.req)
    // H3 readRawBody explicitly reuses Node's rawBody before parsing readBody.
    Object.assign(event.node.req, { rawBody: body })
  } catch (error) {
    setResponseHeader(event, 'connection', 'close')
    throw error
  }
})
