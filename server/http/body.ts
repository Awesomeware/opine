import type { IncomingMessage } from 'node:http'

// Includes JSON escaping of every allowed post character and the maximum tag list.
export const requestBodyLimit = 128 * 1024

function tooLarge() {
  return Object.assign(new Error('Request body exceeds 128 KiB.'), { statusCode: 413 })
}

/** Bound the Node request before H3 parses JSON or allocates its complete raw body. */
export async function readBoundedBody(request: IncomingMessage): Promise<Buffer> {
  if (Number(request.headers['content-length']) > requestBodyLimit) throw tooLarge()
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0

    function cleanup() {
      request.off('data', onData)
      request.off('end', onEnd)
      request.off('error', onError)
      request.off('aborted', onAborted)
    }
    function onError(error: Error) {
      cleanup()
      reject(error)
    }
    function onAborted() {
      onError(Object.assign(new Error('Request aborted.'), { statusCode: 400 }))
    }
    function onData(chunk: Buffer) {
      size += chunk.length
      if (size > requestBodyLimit) {
        cleanup()
        chunks.length = 0
        // Discard the remainder without retaining it; the response closes this connection.
        request.resume()
        reject(tooLarge())
        return
      }
      chunks.push(chunk)
    }
    function onEnd() {
      cleanup()
      resolve(Buffer.concat(chunks, size))
    }
    request.on('data', onData)
    request.once('end', onEnd)
    request.once('error', onError)
    request.once('aborted', onAborted)
  })
}
