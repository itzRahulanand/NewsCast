import { ChevronDown, Download, ExternalLink } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { IconButton } from '../../components/IconButton'
import { apiUrl } from '../../lib/api'
import { formatDate } from '../../lib/format'
import styles from './NowPlaying.module.css'
import { PlayButton, SkipButtons, SpeedButton } from './PlayerControls'
import { usePlayerState } from './context'
import { SeekBar } from './SeekBar'
import { Transcript } from './Transcript'

interface Props {
  open: boolean
  onClose: () => void
}

/** Full-screen player with artwork, controls and the live transcript. */
export function NowPlaying({ open, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { current, position, status } = usePlayerState()
  const article = current?.article

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal?.()
    if (!open && element.open) element.close()
  }, [open, article])

  if (!current || !article) return null
  const generating = status === 'generating'
  const byline = [article.author, formatDate(article.published_at)].filter(Boolean)

  return (
    <dialog ref={dialog} className={styles.dialog} onClose={onClose} aria-label="Now playing">
      <div className={styles.layout}>
        <div className={styles.side}>
          <div className={styles.topbar}>
            <IconButton icon={ChevronDown} label="Close player" onClick={onClose} />
            <p className={styles.nameplate} aria-hidden>
              NewsCast
            </p>
            <p className={styles.state}>{generating ? 'Preparing audio…' : 'Now playing'}</p>
          </div>
          <div className={styles.meta}>
            <p className={styles.source}>{article.source}</p>
            <h2 className={styles.title}>{article.title}</h2>
            {byline.length > 0 && (
              <p className={styles.byline}>
                {byline.map((part) => (
                  <span key={part}>{part}</span>
                ))}
              </p>
            )}
          </div>
          <div className={styles.deck}>
            <SeekBar current={current} position={position} generating={generating} />
            <div className={styles.controls}>
              <SpeedButton />
              <SkipButtons>
                <PlayButton size="lg" />
              </SkipButtons>
              {current.downloadUrl ? (
                <a
                  className={styles.iconLink}
                  href={apiUrl(`${current.downloadUrl}?download=1`)}
                  download
                  aria-label="Download MP3"
                  title="Download MP3"
                >
                  <Download aria-hidden size={20} strokeWidth={1.75} />
                </a>
              ) : (
                <span className={styles.iconLink} aria-hidden />
              )}
            </div>
          </div>
          {article.image_url && (
            <img
              className={styles.art}
              src={article.image_url}
              alt=""
              referrerPolicy="no-referrer"
            />
          )}
          <a className={styles.original} href={article.url} target="_blank" rel="noreferrer">
            Read on {article.source}
            <ExternalLink aria-hidden size={14} strokeWidth={1.75} />
          </a>
        </div>
        <div className={styles.reading}>
          <h3 className="visually-hidden">Transcript</h3>
          <Transcript current={current} position={position} />
        </div>
      </div>
    </dialog>
  )
}
