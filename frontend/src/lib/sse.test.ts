import { describe, expect, it } from 'vitest'
import { readEventStream } from './sse'

function streamOf(...parts: string[]) {
  const encoder = new TextEncoder()
  return new ReadableStream<Uint8Array>({
    start(controller) {
      parts.forEach((part) => controller.enqueue(encoder.encode(part)))
      controller.close()
    },
  })
}

async function collect(stream: ReadableStream<Uint8Array>) {
  const events = []
  for await (const event of readEventStream(stream)) events.push(event)
  return events
}

describe('readEventStream', () => {
  it('parses events split across network chunks', async () => {
    const events = await collect(
      streamOf('event: article\nda', 'ta: {"id":1}\n\nevent: chunk\n', 'data: {"index":0}\n\n'),
    )
    expect(events).toEqual([
      { event: 'article', data: '{"id":1}' },
      { event: 'chunk', data: '{"index":0}' },
    ])
  })

  it('joins multi-line data, skips comments and handles CRLF', async () => {
    const events = await collect(
      streamOf(': keep-alive\r\n\r\nevent: done\r\ndata: a\r\ndata: b\r\n\r\n'),
    )
    expect(events).toEqual([{ event: 'done', data: 'a\nb' }])
  })

  it('emits a final event without a trailing blank line', async () => {
    expect(await collect(streamOf('data: last'))).toEqual([{ event: 'message', data: 'last' }])
  })
})
