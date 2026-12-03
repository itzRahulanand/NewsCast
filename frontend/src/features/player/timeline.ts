import type { ChunkInfo } from '../../lib/types'

/** Global start time of each chunk, derived from the durations before it. */
export function chunkStarts(chunks: ChunkInfo[]): number[] {
  const starts: number[] = []
  let total = 0
  for (const chunk of chunks) {
    starts.push(total)
    total += chunk.duration
  }
  return starts
}

export function readyDuration(chunks: ChunkInfo[]): number {
  return chunks.reduce((sum, chunk) => sum + chunk.duration, 0)
}

/** Index of the ready chunk containing global time `t` (last chunk if past the end). */
export function chunkIndexAt(chunks: ChunkInfo[], t: number): number {
  const starts = chunkStarts(chunks)
  let index = 0
  for (let i = 0; i < starts.length; i++) if (starts[i] <= t) index = i
  return index
}

/** Index of the sentence being spoken at global time `t`, or -1 before any audio. */
export function sentenceIndexAt(chunks: ChunkInfo[], t: number): number {
  let current = -1
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.sentence_starts.length; i++) {
      if (chunk.sentence_starts[i] > t) return current
      current = chunk.first_sentence + i
    }
  }
  return current
}

/** Start time of a sentence if its chunk is ready. */
export function sentenceStart(chunks: ChunkInfo[], sentence: number): number | null {
  for (const chunk of chunks) {
    const offset = sentence - chunk.first_sentence
    if (offset >= 0 && offset < chunk.sentence_starts.length) return chunk.sentence_starts[offset]
  }
  return null
}

/**
 * Total length: exact once every chunk is ready, otherwise extrapolated from the speaking
 * rate (seconds per character) of the chunks we have.
 */
export function estimateDuration(sentences: string[], chunks: ChunkInfo[], totalChunks: number) {
  const ready = readyDuration(chunks)
  if (chunks.length === 0 || chunks.length >= totalChunks) return ready
  const last = chunks[chunks.length - 1]
  const spokenSentences = last.first_sentence + last.sentence_starts.length
  const charCount = (from: number, to: number) =>
    sentences.slice(from, to).reduce((sum, s) => sum + s.length + 1, 0)
  const secondsPerChar = ready / Math.max(charCount(0, spokenSentences), 1)
  return ready + charCount(spokenSentences, sentences.length) * secondsPerChar
}
