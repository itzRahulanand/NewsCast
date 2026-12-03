import { useCallback, useEffect, useRef } from 'react'
import { ApiError, streamConversion } from '../../lib/api'
import type { ArticleMeta, ListenMode, ListenOptions } from '../../lib/types'
import { usePlayer } from '../player/context'

interface Finished {
  id: string
  url: string
  voice: string
  mode: ListenMode
  article: ArticleMeta
  duration: number
}

/** Runs a conversion stream and feeds each event into the player. */
export function useConversion(onFinished: (result: Finished) => void) {
  const player = usePlayer()
  const controller = useRef<AbortController | null>(null)
  const finishedRef = useRef(onFinished)
  useEffect(() => {
    finishedRef.current = onFinished
  }, [onFinished])

  useEffect(() => () => controller.current?.abort(), [])

  return useCallback(
    async (url: string, options: ListenOptions) => {
      controller.current?.abort()
      const current = new AbortController()
      controller.current = current
      player.begin(url)
      try {
        for await (const { event, data } of streamConversion(url, options, current.signal)) {
          if (event === 'article') player.receiveArticle(data)
          else if (event === 'chunk') player.receiveChunk(data)
          else if (event === 'error') player.fail(data)
          else if (event === 'done') {
            player.finish(data)
            const loaded = player.getSnapshot().current
            if (loaded?.article) {
              finishedRef.current({
                id: loaded.id,
                url,
                voice: loaded.voice,
                mode: loaded.mode,
                article: loaded.article,
                duration: data.duration,
              })
            }
          }
        }
      } catch (error) {
        if (current.signal.aborted) return
        player.fail(
          error instanceof ApiError
            ? { code: error.code, message: error.message }
            : { code: 'unknown', message: 'Something went wrong. Try again.' },
        )
      }
    },
    [player],
  )
}
