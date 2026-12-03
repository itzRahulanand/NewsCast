import { formatClock } from '../../lib/format'
import type { LoadedArticle } from './ChunkedPlayer'
import { usePlayer } from './context'
import styles from './SeekBar.module.css'
import { SegmentedProgress } from './SegmentedProgress'
import { estimateDuration } from './timeline'

interface Props {
  current: LoadedArticle
  position: number
  generating: boolean
}

export function SeekBar({ current, position, generating }: Props) {
  const player = usePlayer()
  const total =
    current.duration ?? estimateDuration(current.sentences, current.chunks, current.totalChunks)
  const remaining = Math.max(total - position, 0)

  return (
    <div className={styles.seek}>
      <div className={styles.control}>
        <SegmentedProgress current={current} position={position} generating={generating} />
        <input
          className={styles.range}
          type="range"
          min={0}
          max={Math.max(total, 1)}
          step={1}
          value={Math.min(position, total)}
          onChange={(event) => player.seek(Number(event.target.value))}
          aria-label="Seek"
          aria-valuetext={`${formatClock(position)} of ${generating ? 'about ' : ''}${formatClock(total)}`}
        />
      </div>
      <div className={styles.times}>
        <span>{formatClock(position)}</span>
        <span>
          {generating ? `about ${formatClock(remaining)} left` : `−${formatClock(remaining)}`}
        </span>
      </div>
    </div>
  )
}
