import type { LoadedArticle } from './ChunkedPlayer'
import styles from './SegmentedProgress.module.css'
import { estimateDuration, readyDuration } from './timeline'

interface Props {
  current: LoadedArticle
  position: number
  generating: boolean
  thin?: boolean
}

/**
 * Playback progress drawn as the audio parts it's made of: ready parts are solid, parts
 * still being generated are hatched, sized by their (estimated) length.
 */
export function SegmentedProgress({ current, position, generating, thin = false }: Props) {
  const total =
    current.duration ?? estimateDuration(current.sentences, current.chunks, current.totalChunks)
  const pendingCount = Math.max(current.totalChunks - current.chunks.length, 0)
  const pendingEach = pendingCount
    ? Math.max(total - readyDuration(current.chunks), 0) / pendingCount
    : 0
  const widths = [
    ...current.chunks.map((chunk) => chunk.duration),
    ...Array<number>(pendingCount).fill(pendingEach),
  ]
  const played = total > 0 ? Math.min(position / total, 1) : 0

  return (
    <div className={`${styles.track} ${thin ? styles.thin : ''}`} aria-hidden>
      <div className={`${styles.segments} ${generating ? styles.split : ''}`}>
        {widths.map((width, index) => (
          <span
            key={index}
            className={index < current.chunks.length ? styles.ready : styles.pending}
            style={{ flexGrow: Math.max(width, 0.001) }}
          />
        ))}
      </div>
      <div className={styles.played} style={{ width: `${played * 100}%` }} />
    </div>
  )
}
