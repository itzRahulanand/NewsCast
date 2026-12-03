// Mirrors the backend's /api/v1 models.

export interface ArticleMeta {
  url: string
  title: string
  source: string
  author: string | null
  published_at: string | null
  image_url: string | null
  language: string | null
}

export type ListenMode = 'full' | 'summary'

export interface ListenOptions {
  voice?: string
  mode: ListenMode
}

export interface Voice {
  id: string
  name: string
  gender: string
  language: string
  locale: string
}

export interface Features {
  quick_listen: boolean
  accounts: boolean
}

export interface ArticlePreview extends ArticleMeta {
  minutes: number
}

export interface ChunkInfo {
  index: number
  total: number
  audio_url: string
  duration: number
  first_sentence: number
  sentence_starts: number[]
}

export interface ArticleEvent {
  id: string
  voice: string
  mode: ListenMode
  article: ArticleMeta
  sentences: string[]
  paragraph_starts: number[]
  total_chunks: number
}

export interface DoneEvent {
  download_url: string
  duration: number
}

export interface Conversion {
  id: string
  voice: string
  mode: ListenMode
  article: ArticleMeta
  sentences: string[]
  paragraph_starts: number[]
  chunks: ChunkInfo[]
  duration: number
  download_url: string
  created_at: string
}

export type ConversionEvent =
  | { event: 'article'; data: ArticleEvent }
  | { event: 'chunk'; data: ChunkInfo }
  | { event: 'done'; data: DoneEvent }
  | { event: 'error'; data: { code: string; message: string } }
