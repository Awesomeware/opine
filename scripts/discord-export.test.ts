import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  collectThreads,
  createdAt,
  createDiscordReader,
  createPseudonymizer,
  exportForum,
  forumId,
  readOpeningMessage,
  type ForumThread,
  type OpeningMessage,
} from './discord-export.ts'

const channel = '123456789012345678'
const start = Date.parse('2026-11-01T00:00:00.000Z')
const end = Date.parse('2026-12-01T00:00:00.000Z')
const authorId = '223456789012345678'

function thread(time = start, name = 'Feedback'): ForumThread {
  return { id: ((BigInt(time) - 1420070400000n) << 22n).toString(), parent_id: channel, name }
}

function message(post: ForumThread, content = 'Improve the map'): OpeningMessage {
  return {
    id: post.id,
    content,
    timestamp: new Date(createdAt(post.id)).toISOString(),
    author: { id: authorId, username: 'original_name', global_name: 'Original Person' },
  }
}

test('snowflake dates are UTC and forum input accepts only an ID or forum channel link', () => {
  assert.equal(createdAt(thread().id), start)
  assert.equal(forumId(channel), channel)
  assert.equal(forumId(`https://discord.com/channels/323456789012345678/${channel}/`), channel)
  for (const value of ['123', '-123456789012345678', '12345678901234567x']) {
    assert.throws(() => createdAt(value), /Invalid Discord identifier/)
  }
  for (const value of [
    `http://discord.com/channels/323456789012345678/${channel}`,
    `https://example.com/channels/323456789012345678/${channel}`,
    `https://discord.com/channels/323456789012345678/${channel}/423456789012345678`,
  ]) {
    assert.throws(() => forumId(value), /forum ID or its channel link/)
  }
})

test('thread collection pages active and archived threads, deduplicates and uses half-open UTC dates', async () => {
  const before = thread(start - 1)
  const first = thread(start)
  const last = thread(end - 1)
  const after = thread(end)
  const paths: string[] = []
  const pages = [
    { threads: [before, thread(start - 2)], has_more: true },
    { threads: [last, after], has_more: false },
    { threads: [before], has_more: true },
    { threads: [first, last], has_more: false },
  ]
  const result = await collectThreads(
    async (path) => {
      paths.push(path)
      return pages[paths.length - 1]
    },
    channel,
    start,
    end,
  )
  assert.deepEqual(result, [first, last])
  assert.deepEqual(
    paths.map((path) => {
      const url = new URL(path, 'https://discord.com')
      assert.equal(url.pathname, `/channels/${channel}/threads/search`)
      assert.equal(url.searchParams.get('sort_by'), 'creation_time')
      assert.equal(url.searchParams.get('sort_order'), 'asc')
      assert.equal(url.searchParams.get('limit'), '25')
      assert.equal(url.searchParams.get('min_id'), (BigInt(first.id) - 1n).toString())
      assert.equal(url.searchParams.get('max_id'), after.id)
      return [url.searchParams.get('archived'), url.searchParams.get('offset')]
    }),
    [
      ['false', '0'],
      ['false', '2'],
      ['true', '0'],
      ['true', '1'],
    ],
  )
})

test('thread collection stops malformed or non-progressing pagination', async () => {
  for (const page of [
    { threads: [], has_more: true },
    { threads: [thread()], has_more: true },
    { threads: [], has_more: 'true' },
    { threads: [{ ...thread(), parent_id: authorId }], has_more: false },
  ]) {
    let requests = 0
    await assert.rejects(
      collectThreads(
        async () => {
          requests++
          assert.ok(requests <= 2, 'pagination must stop instead of looping')
          return page
        },
        channel,
        start,
        end,
      ),
      /pagination made no progress|Unexpected thread listing|Unexpected forum thread/,
    )
  }
})

test('latest sampling merges newest active and archived threads without scanning older pages', async () => {
  const active = [thread(start + 4), thread(start + 1)]
  const archived = [thread(start + 3), thread(start + 2)]
  let requests = 0
  const result = await collectThreads(
    async (path) => {
      requests++
      assert.ok(requests <= 2)
      const query = new URL(path, 'https://discord.com').searchParams
      assert.equal(query.get('sort_order'), 'desc')
      assert.equal(query.get('offset'), '0')
      assert.equal(query.get('limit'), '2')
      return { threads: query.get('archived') === 'true' ? archived : active, has_more: true }
    },
    channel,
    start,
    end,
    2,
  )
  assert.deepEqual(result, [active[0], archived[0]])
})

test('opening messages select only the exact starter, never an adjacent reply', async () => {
  const post = thread()
  const starter = message(post)
  const reply = message(thread(start + 1), 'This is a reply')
  const paths: string[] = []
  assert.deepEqual(
    await readOpeningMessage(async (path) => {
      paths.push(path)
      return [reply, starter]
    }, post),
    starter,
  )
  assert.deepEqual(paths, [`/channels/${post.id}/messages?around=${post.id}&limit=1`])
  assert.equal(await readOpeningMessage(async () => [reply], post), null)
  assert.equal(await readOpeningMessage(async () => [], post), null)
  await assert.rejects(
    readOpeningMessage(async () => ({ messages: [starter] }), post),
    /Unexpected message listing/,
  )
})

test('pseudonyms are consistent and distinct beyond the first name cycle', () => {
  const pseudonymize = createPseudonymizer()
  const post = thread()
  const starter = message(post)
  const first = pseudonymize(post, starter, 0)
  assert.equal(pseudonymize(post, starter, 1).authorName, first.authorName)
  const names = new Set([first.authorName])
  for (let index = 1; index < 70; index++) {
    names.add(
      pseudonymize(
        post,
        {
          ...starter,
          author: { id: (BigInt(authorId) + BigInt(index)).toString() },
        },
        index,
      ).authorName,
    )
  }
  assert.equal(names.size, 70)
})

test('exported posts redact known names, mentions, Discord links and emails without author metadata', () => {
  const mentionedId = '323456789012345678'
  const content = `original_name Original Person @known.user Known Person <@${authorId}> <@!${mentionedId}> <@&${channel}> <#${channel}> https://discord.com/channels/${channel}/${channel} https://cdn.discordapp.com/avatars/private.png https://discord.gg/private person@example.com`
  const post = thread(start, content)
  const result = createPseudonymizer()(
    post,
    {
      ...message(post, content),
      mentions: [{ id: mentionedId, username: 'known.user', global_name: 'Known Person' }],
    },
    0,
  )
  assert.deepEqual(Object.keys(result).sort(), [
    'authorName',
    'classification',
    'createdAt',
    'description',
    'id',
    'reviewFlags',
    'title',
  ])
  assert.equal(result.title, result.description)
  const serialized = JSON.stringify(result)
  for (const raw of [
    authorId,
    mentionedId,
    channel,
    'original_name',
    'Original Person',
    'known.user',
    'Known Person',
    'discord.com',
    'discordapp.com',
    'discord.gg',
    'person@example.com',
  ]) {
    assert.ok(!serialized.includes(raw), `must remove ${raw}`)
  }
  assert.match(result.description, /\[person\]/)
  assert.match(result.description, /\[role\]/)
  assert.match(result.description, /\[channel\]/)
  assert.match(result.description, /\[Discord link\]/)
  assert.match(result.description, /\[email\]/)
  assert.equal(result.classification, null)
  assert.deepEqual(createPseudonymizer()(post, message(post, '  '), 0).reviewFlags, [
    'opening_text_empty',
  ])
})

test('reader uses the user token verbatim and delays sequential requests from five to twenty seconds', async () => {
  const events: string[] = []
  const randomValues = [0, 0.5, 1]
  const read = createDiscordReader('synthetic-user-token', {
    fetch: async (url, options) => {
      assert.equal(new Headers(options?.headers).get('Authorization'), 'synthetic-user-token')
      assert.equal(options?.redirect, 'error')
      events.push(String(url))
      return Response.json({ ok: true })
    },
    pause: async (milliseconds) => {
      events.push(`pause:${milliseconds}`)
    },
    random: () => randomValues.shift()!,
  })
  for (let index = 0; index < 4; index++)
    assert.deepEqual(await read(`/request-${index}`), { ok: true })
  assert.deepEqual(events, [
    'https://discord.com/api/v10/request-0',
    'pause:5000',
    'https://discord.com/api/v10/request-1',
    'pause:12500',
    'https://discord.com/api/v10/request-2',
    'pause:20000',
    'https://discord.com/api/v10/request-3',
  ])
})

test('reader retries 429 after the longer server delay and caps persistent rate-limit retries', async () => {
  const delays: number[] = []
  const attempts: number[] = []
  let requests = 0
  const read = createDiscordReader('synthetic-user-token', {
    onRequest: (count) => attempts.push(count),
    fetch: async () =>
      ++requests === 1
        ? Response.json({ retry_after: 30 }, { status: 429, headers: { 'Retry-After': '45' } })
        : Response.json({ ok: true }),
    pause: async (milliseconds) => {
      delays.push(milliseconds)
    },
    random: () => 0,
  })
  assert.deepEqual(await read('/limited'), { ok: true })
  assert.equal(requests, 2)
  assert.deepEqual(attempts, [1, 2])
  assert.deepEqual(delays, [45_000])
  requests = 0
  delays.length = 0
  const limited = createDiscordReader('synthetic-user-token', {
    fetch: async () => {
      requests++
      return Response.json({ retry_after: 1 }, { status: 429 })
    },
    pause: async (milliseconds) => {
      delays.push(milliseconds)
    },
    random: () => 0,
  })
  await assert.rejects(limited('/limited'), /four attempts/)
  assert.equal(requests, 4)
  assert.deepEqual(delays, [20_000, 20_000, 20_000])
})

test('reader rejects missing or invalid rate-limit delays without retrying', async () => {
  const responses = [
    Response.json({}, { status: 429 }),
    new Response('invalid JSON', { status: 429 }),
    Response.json({ retry_after: null }, { status: 429 }),
    Response.json({ retry_after: false }, { status: 429 }),
    Response.json({ retry_after: '' }, { status: 429, headers: { 'Retry-After': ' ' } }),
    Response.json({ retry_after: 'invalid' }, { status: 429, headers: { 'Retry-After': '-1' } }),
    Response.json({ retry_after: -2 }, { status: 429, headers: { 'Retry-After': 'Infinity' } }),
    Response.json({ retry_after: 86_401 }, { status: 429 }),
  ]
  for (const response of responses) {
    let requests = 0
    const read = createDiscordReader('synthetic-user-token', {
      fetch: async () => {
        requests++
        return response
      },
      pause: async () => assert.fail('an invalid delay must stop without a fabricated wait'),
    })
    await assert.rejects(read('/limited'), /invalid rate-limit delay/)
    assert.equal(requests, 1)
  }
})

test('reader honors a valid retry header when the rate-limit body is malformed', async () => {
  let requests = 0
  const delays: number[] = []
  const read = createDiscordReader('synthetic-user-token', {
    fetch: async () =>
      ++requests === 1
        ? new Response('invalid JSON', { status: 429, headers: { 'Retry-After': '35' } })
        : Response.json({ ok: true }),
    pause: async (milliseconds) => {
      delays.push(milliseconds)
    },
    random: () => 0,
  })
  assert.deepEqual(await read('/limited'), { ok: true })
  assert.equal(requests, 2)
  assert.deepEqual(delays, [35_000])
})

test('reader waits for an exhausted successful response reset before the next request', async () => {
  let requests = 0
  const delays: number[] = []
  const read = createDiscordReader('synthetic-user-token', {
    fetch: async () => {
      requests++
      return Response.json(
        { ok: true },
        requests === 1
          ? {
              headers: { 'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset-After': '60' },
            }
          : {},
      )
    },
    pause: async (milliseconds) => {
      delays.push(milliseconds)
    },
    random: () => 0,
  })
  await read('/first')
  assert.deepEqual(delays, [])
  await read('/second')
  await read('/third')
  assert.equal(requests, 3)
  assert.deepEqual(delays, [60_000, 5_000])
})

test('reader rejects invalid or excessive exhausted-response reset delays', async () => {
  for (const reset of ['-1', 'Infinity', 'invalid', '86401']) {
    let requests = 0
    const read = createDiscordReader('synthetic-user-token', {
      fetch: async () => {
        requests++
        return Response.json(
          { ok: true },
          {
            headers: { 'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset-After': reset },
          },
        )
      },
      pause: async () => assert.fail('invalid reset delays must stop'),
    })
    await assert.rejects(read('/exhausted'), /invalid rate-limit delay/)
    assert.equal(requests, 1)
  }
})

test('reader stops on denied access and malformed JSON without revealing response content', async () => {
  for (const status of [401, 403, 200]) {
    let requests = 0
    const read = createDiscordReader('synthetic-user-token', {
      fetch: async () => {
        requests++
        return new Response('private response body', { status })
      },
      pause: async () => assert.fail('failed requests must not retry'),
    })
    await assert.rejects(read('/failed'), status === 200 ? /invalid JSON/ : /denied access/)
    assert.equal(requests, 1)
  }
})

test('forum export checkpoints incomplete progress and only collects available opening posts', async () => {
  const posts = [thread(start), thread(start + 1)]
  const paths: string[] = []
  const checkpoints: Awaited<ReturnType<typeof exportForum>>[] = []
  const result = await exportForum(
    async (path) => {
      paths.push(path)
      if (path === `/channels/${channel}`) return { id: channel, type: 15 }
      if (path.includes('/threads/search?'))
        return { threads: path.includes('archived=false') ? posts : [], has_more: false }
      if (path === `/channels/${posts[0]!.id}/messages?around=${posts[0]!.id}&limit=1`)
        return [message(posts[0]!)]
      if (path === `/channels/${posts[1]!.id}/messages?around=${posts[1]!.id}&limit=1`)
        return [message(thread(start + 2), 'reply must not export')]
      assert.fail(`Unexpected request: ${path}`)
    },
    channel,
    start,
    end,
    async (data) => {
      checkpoints.push(structuredClone(data))
    },
  )
  assert.equal(result.complete, true)
  assert.deepEqual(result.counts, {
    selectedThreads: 2,
    exportedPosts: 1,
    unavailableOpeningPosts: 1,
  })
  assert.equal(result.posts.length, 1)
  assert.equal(result.posts[0]!.description, 'Improve the map')
  assert.deepEqual(
    checkpoints.map((data) => data.complete),
    [false, false, false, false, true],
  )
  assert.deepEqual(
    checkpoints.map((data) => data.posts.length),
    [0, 0, 1, 1, 1],
  )
  assert.equal(paths.length, 5)
})

test('forum export reuses exact opening messages in listings without extra message requests', async () => {
  const post = thread()
  const result = await exportForum(
    async (path) => {
      if (path === `/channels/${channel}`) return { id: channel, type: 15 }
      if (path.includes('/threads/search?')) {
        return {
          threads: path.includes('archived=false') ? [post] : [],
          first_messages: [message(thread(start + 1), 'reply'), message(post)],
          has_more: false,
        }
      }
      assert.fail('cached opening messages must not trigger more Discord requests')
    },
    channel,
    start,
    end,
    async () => {},
  )
  assert.equal(result.posts[0]!.description, 'Improve the map')
  assert.equal(result.complete, true)
})

test('forum export leaves the last checkpoint incomplete when a later starter request fails', async () => {
  const posts = [thread(start), thread(start + 1)]
  const checkpoints: Awaited<ReturnType<typeof exportForum>>[] = []
  await assert.rejects(
    exportForum(
      async (path) => {
        if (path === `/channels/${channel}`) return { id: channel, type: 15 }
        if (path.includes('/threads/search?'))
          return { threads: path.includes('archived=false') ? posts : [], has_more: false }
        if (path.includes(`/channels/${posts[0]!.id}/messages?`)) return [message(posts[0]!)]
        throw new Error('injected read failure')
      },
      channel,
      start,
      end,
      async (data) => {
        checkpoints.push(structuredClone(data))
      },
    ),
    /injected read failure/,
  )
  assert.equal(checkpoints.length, 3)
  assert.ok(checkpoints.every((data) => !data.complete))
  assert.deepEqual(checkpoints.at(-1)!.counts, {
    selectedThreads: 2,
    exportedPosts: 1,
    unavailableOpeningPosts: 0,
  })
})
