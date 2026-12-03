import { useCallback, useEffect, useState } from 'react'
import { ApiError, previewArticle } from '../../lib/api'
import type { ListenOptions } from '../../lib/types'
import { loadQueue, moveItem, newQueueItem, saveQueue, withPreview } from './queue'
import type { QueueItem } from './queue'

export function useQueue() {
  const [items, setItems] = useState(loadQueue)

  useEffect(() => saveQueue(items), [items])

  const update = (id: string, change: (item: QueueItem) => QueueItem) =>
    setItems((current) => current.map((item) => (item.id === id ? change(item) : item)))

  const add = useCallback((url: string, options: ListenOptions) => {
    const item = newQueueItem(url, options)
    setItems((current) => [...current, item])
    previewArticle(url)
      .then((preview) => update(item.id, (existing) => withPreview(existing, preview)))
      .catch((error: unknown) => {
        // Network trouble isn't the page's fault; only remember real reading problems.
        if (error instanceof ApiError && error.code !== 'network' && error.code !== 'rate_limited')
          update(item.id, (existing) => ({ ...existing, problem: error.message }))
      })
  }, [])

  const remove = useCallback(
    (id: string) => setItems((current) => current.filter((item) => item.id !== id)),
    [],
  )

  const move = useCallback(
    (from: number, to: number) => setItems((current) => moveItem(current, from, to)),
    [],
  )

  return { items, add, remove, move }
}
