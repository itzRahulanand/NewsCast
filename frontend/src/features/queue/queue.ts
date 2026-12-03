import type { ArticlePreview, ListenOptions } from '../../lib/types'

/** A link saved to listen to later (accounts sync this later). */
export interface QueueItem {
  id: string
  url: string
  options: ListenOptions
  title: string | null
  source: string | null
  minutes: number | null
  /** Why the page can't be read, found when it was added. */
  problem: string | null
}

const KEY = 'newscast:queue'

export function loadQueue(): QueueItem[] {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}

export function saveQueue(items: QueueItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items))
}

export function newQueueItem(url: string, options: ListenOptions): QueueItem {
  return {
    id: crypto.randomUUID(),
    url,
    options,
    title: null,
    source: null,
    minutes: null,
    problem: null,
  }
}

export function withPreview(item: QueueItem, preview: ArticlePreview): QueueItem {
  return { ...item, title: preview.title, source: preview.source, minutes: preview.minutes }
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return items
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export function queueLabel(item: QueueItem): string {
  if (item.title) return item.title
  try {
    return new URL(item.url).hostname.replace(/^www\./, '')
  } catch {
    return item.url
  }
}
