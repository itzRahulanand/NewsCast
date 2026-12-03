import { ChevronUp } from 'lucide-react'
import { IconButton } from '../../components/IconButton'
import styles from './MiniPlayer.module.css'
import { PlayButton, SkipButtons, SpeedButton } from './PlayerControls'
import { usePlayerState } from './context'
import { SegmentedProgress } from './SegmentedProgress'

interface Props {
  onExpand: () => void
}

/** Persistent bar at the bottom of the screen while an article is loaded. */
export function MiniPlayer({ onExpand }: Props) {
  const { current, position, status } = usePlayerState()
  if (!current?.article) return null
  const { article } = current

  return (
    <section className={styles.bar} aria-label="Player">
      <SegmentedProgress
        current={current}
        position={position}
        generating={status === 'generating'}
        thin
      />
      <div className={styles.row}>
        <button
          type="button"
          className={styles.info}
          onClick={onExpand}
          aria-label={`Open player: ${article.title}`}
        >
          {article.image_url ? (
            <img
              className={styles.thumb}
              src={article.image_url}
              alt=""
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className={`${styles.thumb} ${styles.thumbEmpty}`} aria-hidden />
          )}
          <span className={styles.text}>
            <span className={styles.title}>{article.title}</span>
            <span className={styles.source}>{article.source}</span>
          </span>
        </button>
        <div className={styles.controls}>
          <div className={styles.wideOnly}>
            <SkipButtons>
              <PlayButton />
            </SkipButtons>
          </div>
          <div className={styles.narrowOnly}>
            <PlayButton />
          </div>
          <div className={styles.wideOnly}>
            <SpeedButton />
          </div>
          <IconButton
            icon={ChevronUp}
            label="Open player"
            onClick={onExpand}
            className={styles.wideOnly}
          />
        </div>
      </div>
    </section>
  )
}
