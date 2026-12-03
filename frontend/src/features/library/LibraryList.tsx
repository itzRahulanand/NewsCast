import { Play, X } from 'lucide-react'
import { IconButton } from '../../components/IconButton'
import { formatListenTime } from '../../lib/format'
import type { LibraryItem } from './library'
import styles from './LibraryList.module.css'

interface Props {
  items: LibraryItem[]
  activeId: string | null
  onPlay: (item: LibraryItem) => void
  onRemove: (item: LibraryItem) => void
}

export function LibraryList({ items, activeId, onPlay, onRemove }: Props) {
  return (
    <section aria-labelledby="library-heading" className={styles.section}>
      <h2 id="library-heading" className={styles.heading}>
        Recently converted
      </h2>
      {items.length === 0 ? (
        <p className={styles.empty}>
          Articles you convert stay here, ready to replay without waiting. Works with most news
          sites and Google News links.
        </p>
      ) : (
        <ul className={styles.list}>
          {items.map((item) => (
            <li
              key={item.id}
              className={styles.item}
              aria-current={item.id === activeId || undefined}
            >
              <button type="button" className={styles.main} onClick={() => onPlay(item)}>
                {item.imageUrl ? (
                  <img
                    className={styles.thumb}
                    src={item.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className={`${styles.thumb} ${styles.thumbEmpty}`} aria-hidden />
                )}
                <span className={styles.text}>
                  <span className={styles.title}>{item.title}</span>
                  <span className={styles.meta}>
                    <span>{item.source}</span>
                    <span>{formatListenTime(item.duration)}</span>
                    {item.mode === 'summary' && <span>Quick listen</span>}
                  </span>
                </span>
                <Play aria-hidden size={18} strokeWidth={1.75} className={styles.playHint} />
              </button>
              <IconButton
                icon={X}
                label={`Remove “${item.title}”`}
                onClick={() => onRemove(item)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
