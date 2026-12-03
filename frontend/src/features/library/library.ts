import type { ArticleMeta } from '../../lib/types'

/** A finished conversion remembered on this device (accounts sync this later). */
export interface LibraryItem {
  id: string
  url: string
  voice: string
  title: string
  source: string
  imageUrl: string | null
  duration: number
  savedAt: string
}

const KEY = 'newscast:library'
const LIMIT = 50

export function loadLibrary(): LibraryItem[] {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}

export function saveToLibrary(
  items: LibraryItem[],
  entry: { id: string; url: string; voice: string; article: ArticleMeta; duration: number },
): LibraryItem[] {
  const item: LibraryItem = {
    id: entry.id,
    url: entry.url,
    voice: entry.voice,
    title: entry.article.title,
    source: entry.article.source,
    imageUrl: entry.article.image_url,
    duration: entry.duration,
    savedAt: new Date().toISOString(),
  }
  const next = [item, ...items.filter((existing) => existing.id !== item.id)].slice(0, LIMIT)
  localStorage.setItem(KEY, JSON.stringify(next))
  return next
}

export function removeFromLibrary(items: LibraryItem[], id: string): LibraryItem[] {
  const next = items.filter((item) => item.id !== id)
  localStorage.setItem(KEY, JSON.stringify(next))
  return next
}
