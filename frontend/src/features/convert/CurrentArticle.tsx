import { Download } from 'lucide-react'
import { apiUrl } from '../../lib/api'
import { formatDate, formatListenTime } from '../../lib/format'
import { usePlayerState } from '../player/context'
import { estimateDuration } from '../player/timeline'
import styles from './CurrentArticle.module.css'

interface Props {
  onOpenPlayer: () => void
}

/** The article being converted or played: a skeleton until its metadata arrives. */
export function CurrentArticle({ onOpenPlayer }: Props) {
  const { status, current } = usePlayerState()
  if (!current || status === 'idle') return null

  const article = current.article
  if (!article) {
    return (
      <section className={styles.card} aria-busy="true" aria-label="Loading article">
        <div className={`${styles.image} ${styles.skeleton}`} />
        <div className={styles.body}>
          <div className={`${styles.skeleton} ${styles.lineShort}`} />
          <div className={`${styles.skeleton} ${styles.lineTitle}`} />
          <div className={`${styles.skeleton} ${styles.lineTitle} ${styles.lineTitleEnd}`} />
          <p className={styles.status} aria-live="polite">
            Reading the article…
          </p>
        </div>
      </section>
    )
  }

  const ready = current.chunks.length
  const generating = status === 'generating'
  const length =
    current.duration ?? estimateDuration(current.sentences, current.chunks, current.totalChunks)
  const byline = [article.author, formatDate(article.published_at)].filter(Boolean)

  return (
    <section className={styles.card} aria-label="Current article">
      {article.image_url ? (
        <img className={styles.image} src={article.image_url} alt="" referrerPolicy="no-referrer" />
      ) : (
        <div className={`${styles.image} ${styles.imageEmpty}`} aria-hidden />
      )}
      <div className={styles.body}>
        <p className={styles.source}>{article.source}</p>
        <h2 className={styles.title}>
          <button type="button" className={styles.titleButton} onClick={onOpenPlayer}>
            {article.title}
          </button>
        </h2>
        {byline.length > 0 && (
          <p className={styles.byline}>
            {byline.map((part) => (
              <span key={part}>{part}</span>
            ))}
          </p>
        )}
        <div className={styles.footer}>
          <p className={styles.status} aria-live="polite">
            {generating
              ? `Preparing audio… ${ready} of ${current.totalChunks} parts`
              : formatListenTime(length)}
          </p>
          {current.downloadUrl && (
            <a
              className={styles.download}
              href={apiUrl(`${current.downloadUrl}?download=1`)}
              download
            >
              <Download aria-hidden size={16} strokeWidth={1.75} />
              Download MP3
            </a>
          )}
        </div>
      </div>
    </section>
  )
}
