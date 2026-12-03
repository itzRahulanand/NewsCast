import type {
  ArticleEvent,
  ArticleMeta,
  ChunkInfo,
  Conversion,
  DoneEvent,
  ListenMode,
} from '../../lib/types'
import { chunkIndexAt, chunkStarts, readyDuration } from './timeline'

export interface PlayerError {
  code: string
  message: string
}

export interface LoadedArticle {
  id: string
  voice: string
  mode: ListenMode
  url: string
  article: ArticleMeta | null
  sentences: string[]
  paragraphStarts: number[]
  totalChunks: number
  chunks: ChunkInfo[]
  downloadUrl: string | null
  duration: number | null
}

export interface PlayerState {
  /** preparing: fetching the article; generating: audio parts still arriving. */
  status: 'idle' | 'preparing' | 'generating' | 'ready' | 'error'
  current: LoadedArticle | null
  error: PlayerError | null
  playing: boolean
  buffering: boolean
  position: number
  rate: number
}

type Source = { kind: 'chunk'; index: number } | { kind: 'full' }

const SILENT_WAV =
  'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA=='

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2] as const

/**
 * Plays an article whose audio arrives as sequential MP3 chunks, presenting them as one
 * continuous timeline. Once the full file exists it switches to it at the next chunk
 * boundary (or seek), so long listening sessions — and lock-screen playback — don't depend
 * on chunk hand-offs.
 */
export class ChunkedPlayer {
  private onArticleEnd: (() => void) | null = null
  private state: PlayerState
  private listeners = new Set<() => void>()
  private source: Source | null = null
  private awaitingNextChunk = false
  private readonly audio: HTMLAudioElement
  private readonly resolveUrl: (path: string) => string

  constructor(audio: HTMLAudioElement, resolveUrl: (path: string) => string = (p) => p, rate = 1) {
    this.audio = audio
    this.resolveUrl = resolveUrl
    this.state = {
      status: 'idle',
      current: null,
      error: null,
      playing: false,
      buffering: false,
      position: 0,
      rate,
    }
    audio.addEventListener('timeupdate', this.onTimeUpdate)
    audio.addEventListener('ended', this.onEnded)
    audio.addEventListener('waiting', () => this.set({ buffering: true }))
    audio.addEventListener('playing', () => this.set({ buffering: false }))
    audio.addEventListener('error', this.onAudioError)
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = () => this.state

  // --- Loading -------------------------------------------------------------------------

  /** Must be called from a user gesture (e.g. form submit) so later play() calls work. */
  begin(url: string) {
    this.stopAudio()
    this.unlockAudio()
    this.set({
      status: 'preparing',
      error: null,
      playing: true,
      buffering: false,
      position: 0,
      current: {
        id: '',
        voice: '',
        mode: 'full',
        url,
        article: null,
        sentences: [],
        paragraphStarts: [],
        totalChunks: 0,
        chunks: [],
        downloadUrl: null,
        duration: null,
      },
    })
  }

  receiveArticle(event: ArticleEvent) {
    const current = this.state.current
    if (!current) return
    this.set({
      current: {
        ...current,
        id: event.id,
        voice: event.voice,
        mode: event.mode,
        article: event.article,
        sentences: event.sentences,
        paragraphStarts: event.paragraph_starts,
        totalChunks: event.total_chunks,
      },
      status: 'generating',
    })
  }

  receiveChunk(chunk: ChunkInfo) {
    const current = this.state.current
    if (!current) return
    this.set({ current: { ...current, chunks: [...current.chunks, chunk] } })
    if (chunk.index === 0 && this.state.playing && !this.source) {
      this.load({ kind: 'chunk', index: 0 }, 0, true)
    } else if (this.awaitingNextChunk && this.source?.kind === 'chunk') {
      if (chunk.index === this.source.index + 1) {
        this.awaitingNextChunk = false
        this.load({ kind: 'chunk', index: chunk.index }, 0, true)
      }
    }
  }

  finish(done: DoneEvent) {
    const current = this.state.current
    if (!current) return
    this.set({
      status: 'ready',
      current: { ...current, downloadUrl: done.download_url, duration: done.duration },
    })
    if (this.awaitingNextChunk) {
      this.awaitingNextChunk = false
      this.set({ playing: false, buffering: false })
    }
  }

  fail(error: PlayerError) {
    const hasAudio = (this.state.current?.chunks.length ?? 0) > 0
    // Keep whatever audio already arrived playable; only a total failure clears the player.
    this.set({
      status: 'error',
      error,
      ...(hasAudio ? {} : { current: null, playing: false }),
      buffering: false,
    })
  }

  /** Run `handler` when an article plays through to its end, e.g. to start the next one. */
  setArticleEndHandler(handler: (() => void) | null) {
    this.onArticleEnd = handler
  }

  dismissError() {
    this.set({ error: null, status: this.state.current ? 'ready' : 'idle' })
  }

  /** Load a finished conversion (e.g. from the library) without starting playback. */
  open(conversion: Conversion, url: string, position = 0) {
    this.stopAudio()
    this.set({
      status: 'ready',
      error: null,
      playing: false,
      buffering: false,
      position: Math.min(position, conversion.duration),
      current: {
        id: conversion.id,
        voice: conversion.voice,
        mode: conversion.mode,
        url,
        article: conversion.article,
        sentences: conversion.sentences,
        paragraphStarts: conversion.paragraph_starts,
        totalChunks: conversion.chunks.length,
        chunks: conversion.chunks,
        downloadUrl: conversion.download_url,
        duration: conversion.duration,
      },
    })
  }

  // --- Transport -----------------------------------------------------------------------

  play() {
    if (!this.state.current?.chunks.length) {
      this.set({ playing: true })
      return
    }
    this.set({ playing: true })
    if (this.source) {
      this.startAudio()
    } else {
      this.seek(this.state.position)
    }
  }

  pause() {
    this.awaitingNextChunk = false
    this.audio.pause()
    this.set({ playing: false, buffering: false })
  }

  toggle() {
    if (this.state.playing) this.pause()
    else this.play()
  }

  skip(seconds: number) {
    this.seek(this.state.position + seconds)
  }

  seek(target: number) {
    const current = this.state.current
    if (!current?.chunks.length) return
    const end = current.duration ?? readyDuration(current.chunks)
    const t = Math.min(Math.max(target, 0), Math.max(end - 0.05, 0))
    this.awaitingNextChunk = false
    this.set({ position: t })

    const autoplay = this.state.playing
    if (current.downloadUrl) {
      if (this.source?.kind === 'full') this.audio.currentTime = t
      else this.load({ kind: 'full' }, t, autoplay)
      return
    }
    const index = chunkIndexAt(current.chunks, t)
    const offset = t - chunkStarts(current.chunks)[index]
    if (this.source?.kind === 'chunk' && this.source.index === index) {
      this.audio.currentTime = offset
      if (autoplay) this.startAudio()
    } else {
      this.load({ kind: 'chunk', index }, offset, autoplay)
    }
  }

  setRate(rate: number) {
    this.audio.playbackRate = rate
    this.set({ rate })
  }

  // --- Internals -----------------------------------------------------------------------

  private set(patch: Partial<PlayerState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((listener) => listener())
  }

  private sourceStart(): number {
    if (!this.source || this.source.kind === 'full' || !this.state.current) return 0
    return chunkStarts(this.state.current.chunks)[this.source.index] ?? 0
  }

  private load(source: Source, offset: number, autoplay: boolean) {
    const current = this.state.current
    if (!current) return
    const path =
      source.kind === 'full' ? current.downloadUrl : current.chunks[source.index]?.audio_url
    if (!path) return
    this.source = source
    this.audio.src = this.resolveUrl(path)
    this.audio.playbackRate = this.state.rate
    // Safari ignores currentTime until metadata has loaded.
    this.audio.addEventListener(
      'loadedmetadata',
      () => {
        if (offset > 0) this.audio.currentTime = offset
        this.audio.playbackRate = this.state.rate
      },
      { once: true },
    )
    if (autoplay) this.startAudio()
  }

  private startAudio() {
    this.audio.play().catch((error: unknown) => {
      // Autoplay blocked: show the play button instead of a silent "playing" state.
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.set({ playing: false, buffering: false })
      }
    })
  }

  // Safari only allows programmatic play() on an element that has played during a user
  // gesture, and our audio arrives seconds after the click. A silent clip unlocks it.
  private unlockAudio() {
    this.audio.src = SILENT_WAV
    this.audio.play().catch(() => undefined)
  }

  private stopAudio() {
    this.audio.pause()
    this.audio.removeAttribute('src')
    this.source = null
    this.awaitingNextChunk = false
  }

  private onTimeUpdate = () => {
    if (!this.source) return
    this.set({ position: this.sourceStart() + this.audio.currentTime })
  }

  private onEnded = () => {
    const current = this.state.current
    if (!current || !this.source) return
    if (this.source.kind === 'full') {
      this.set({ playing: false, position: current.duration ?? this.state.position })
      this.onArticleEnd?.()
      return
    }
    const next = this.source.index + 1
    const boundary = this.sourceStart() + (current.chunks[this.source.index]?.duration ?? 0)
    if (current.downloadUrl) {
      this.load({ kind: 'full' }, boundary, true)
    } else if (current.chunks[next]) {
      this.load({ kind: 'chunk', index: next }, 0, true)
    } else if (this.state.status === 'generating') {
      this.awaitingNextChunk = true
      this.set({ buffering: true, position: boundary })
    } else {
      this.set({ playing: false, position: boundary })
      if (this.state.status === 'ready') this.onArticleEnd?.()
    }
  }

  private onAudioError = () => {
    if (!this.source) return
    this.set({
      playing: false,
      buffering: false,
      error: {
        code: 'audio_failed',
        message: "This audio couldn't be played. Try converting again.",
      },
    })
  }
}
