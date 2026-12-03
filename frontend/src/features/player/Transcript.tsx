import { useEffect, useMemo, useRef } from 'react'
import type { LoadedArticle } from './ChunkedPlayer'
import { usePlayer } from './context'
import { sentenceIndexAt, sentenceStart } from './timeline'
import styles from './Transcript.module.css'

interface Props {
  current: LoadedArticle
  position: number
}

const MANUAL_SCROLL_PAUSE_MS = 4000

/** Article text with the sentence being read highlighted; click a sentence to jump to it. */
export function Transcript({ current, position }: Props) {
  const player = usePlayer()
  const active = sentenceIndexAt(current.chunks, position)
  const lastChunk = current.chunks[current.chunks.length - 1]
  const spokenUpTo = lastChunk ? lastChunk.first_sentence + lastChunk.sentence_starts.length : 0
  const container = useRef<HTMLDivElement>(null)
  const lastManualScroll = useRef(0)

  const paragraphs = useMemo(() => {
    const starts = current.paragraphStarts.length ? current.paragraphStarts : [0]
    return starts.map((start, i) => {
      const end = starts[i + 1] ?? current.sentences.length
      return current.sentences
        .slice(start, end)
        .map((text, offset) => ({ text, index: start + offset }))
    })
  }, [current.paragraphStarts, current.sentences])

  const previousActive = useRef(-1)

  // Follow along only while the listener is reading: if the last highlighted sentence is off
  // screen (e.g. they're looking at the controls on a phone), don't yank the page around.
  useEffect(() => {
    const previous = previousActive.current
    previousActive.current = active
    if (active < 0 || Date.now() - lastManualScroll.current < MANUAL_SCROLL_PAUSE_MS) return
    const find = (index: number) =>
      container.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)
    const previousElement = previous >= 0 ? find(previous) : find(active)
    const rect = previousElement?.getBoundingClientRect()
    if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    find(active)?.scrollIntoView?.({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [active])

  const jumpTo = (target: EventTarget) => {
    const index = Number((target as HTMLElement).dataset.index)
    const start = sentenceStart(current.chunks, index)
    if (start !== null) player.seek(start)
  }

  const markManualScroll = () => {
    lastManualScroll.current = Date.now()
  }

  return (
    // Sentence clicks are a mouse/touch shortcut; keyboard users seek with the slider and skip buttons.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      ref={container}
      className={styles.transcript}
      onClick={(event) => jumpTo(event.target)}
      onWheel={markManualScroll}
      onTouchMove={markManualScroll}
    >
      {paragraphs.map((sentences) => (
        <p key={sentences[0]?.index} className={styles.paragraph}>
          {sentences.map(({ text, index }) => (
            <span
              key={index}
              data-index={index}
              aria-current={index === active ? 'true' : undefined}
              className={[
                styles.sentence,
                index === active ? styles.active : '',
                index >= spokenUpTo ? styles.pending : '',
              ].join(' ')}
            >
              {text}{' '}
            </span>
          ))}
        </p>
      ))}
    </div>
  )
}
