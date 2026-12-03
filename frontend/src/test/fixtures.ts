import type { ArticleEvent, ChunkInfo } from '../lib/types'

export const SENTENCES = ['First sentence here.', 'Second one.', 'Third one is longer.', 'Fourth.']

export const ARTICLE_EVENT: ArticleEvent = {
  id: 'a'.repeat(32),
  voice: 'en-IN-NeerjaNeural',
  mode: 'full',
  article: {
    url: 'https://news.example.com/story',
    title: 'Harbour town opens tidal power plant',
    source: 'The Coastal Ledger',
    author: 'Priya Raman',
    published_at: '2026-11-30',
    image_url: null,
    language: 'en',
  },
  sentences: SENTENCES,
  paragraph_starts: [0, 2],
  total_chunks: 2,
}

/** Two chunks of 10s each; sentences 0–1 in the first, 2–3 in the second. */
export const CHUNKS: ChunkInfo[] = [
  {
    index: 0,
    total: 2,
    audio_url: '/api/v1/audio/x/0.mp3',
    duration: 10,
    first_sentence: 0,
    sentence_starts: [0, 4],
  },
  {
    index: 1,
    total: 2,
    audio_url: '/api/v1/audio/x/1.mp3',
    duration: 10,
    first_sentence: 2,
    sentence_starts: [10, 15],
  },
]

/** Minimal stand-in for HTMLAudioElement that records what the player asks of it. */
export class FakeAudio extends EventTarget {
  src = ''
  currentTime = 0
  playbackRate = 1
  paused = true
  plays = 0

  play() {
    this.paused = false
    this.plays += 1
    return Promise.resolve()
  }

  pause() {
    this.paused = true
  }

  removeAttribute(name: string) {
    if (name === 'src') this.src = ''
  }

  emit(type: string) {
    this.dispatchEvent(new Event(type))
  }

  asElement() {
    return this as unknown as HTMLAudioElement
  }
}
