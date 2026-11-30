import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import type { IncomingMessage } from 'node:http'
import { readBoundedBody, requestBodyLimit } from './body.ts'

function request(chunks: Buffer[], length?: string) {
  const stream = Readable.from(chunks) as IncomingMessage
  stream.headers = length ? { 'content-length': length } : { 'transfer-encoding': 'chunked' }
  return stream
}

test('rejects oversized declared and streamed bodies before collecting the entire request', async () => {
  await assert.rejects(readBoundedBody(request([], String(requestBodyLimit + 1))), {
    statusCode: 413,
  })
  await assert.rejects(
    readBoundedBody(request([Buffer.alloc(requestBodyLimit), Buffer.from('x')])),
    { statusCode: 413 },
  )
})

test('accepts maximum escaped Unicode content and does not trust a smaller declared length', async () => {
  const body = Buffer.from(
    `{"title":"${'\\u754c'.repeat(200)}","description":"${'\\u754c'.repeat(10000)}","desiredImprovement":"${'\\u754c'.repeat(5000)}"}`,
  )
  assert.deepEqual(await readBoundedBody(request([body])), body)
  await assert.rejects(readBoundedBody(request([Buffer.alloc(requestBodyLimit + 1)], '1')), {
    statusCode: 413,
  })
})
