import { GripVertical, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { IconButton } from '../../components/IconButton'
import { queueLabel } from './queue'
import type { QueueItem } from './queue'
import styles from './QueueList.module.css'

interface Props {
  items: QueueItem[]
  onPlay: (item: QueueItem) => void
  onRemove: (item: QueueItem) => void
  onMove: (from: number, to: number) => void
}

export function QueueList({ items, onPlay, onRemove, onMove }: Props) {
  const [dragId, setDragId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const listRef = useRef<HTMLOListElement>(null)
  const hintId = useId()

  if (items.length === 0) return null

  const announce = (item: QueueItem, index: number) =>
    setAnnouncement(`Moved “${queueLabel(item)}” to position ${index + 1} of ${items.length}.`)

  const onGripKey = (event: KeyboardEvent, index: number) => {
    const to = event.key === 'ArrowUp' ? index - 1 : event.key === 'ArrowDown' ? index + 1 : null
    if (to === null) return
    event.preventDefault()
    if (to < 0 || to >= items.length) return
    const item = items[index]
    onMove(index, to)
    announce(item, to)
    // Reordering moves the DOM node, which can drop focus in some browsers.
    requestAnimationFrame(() =>
      listRef.current?.querySelector<HTMLElement>(`[data-grip="${item.id}"]`)?.focus(),
    )
  }

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragId(id)
  }

  const onPointerMove = (event: PointerEvent) => {
    if (!dragId) return
    const row = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-queue-index]')
    if (!row) return
    const from = items.findIndex((item) => item.id === dragId)
    const to = Number(row.dataset.queueIndex)
    const { top, height } = row.getBoundingClientRect()
    const pastMiddle =
      to > from ? event.clientY > top + height / 2 : event.clientY < top + height / 2
    if (to !== from && pastMiddle) onMove(from, to)
  }

  const onPointerEnd = () => {
    const index = items.findIndex((item) => item.id === dragId)
    if (index >= 0) announce(items[index], index)
    setDragId(null)
  }

  return (
    <section id="up-next" aria-labelledby="queue-heading" className={styles.section}>
      <h2 id="queue-heading" className={styles.heading}>
        Up next <span className={styles.count}>{items.length}</span>
      </h2>
      <p id={hintId} className="visually-hidden">
        Drag, or press the up and down arrow keys, to change the order.
      </p>
      <ol className={styles.list} ref={listRef}>
        {items.map((item, index) => (
          <li
            key={item.id}
            className={styles.item}
            data-queue-index={index}
            data-dragging={item.id === dragId || undefined}
          >
            <button
              type="button"
              className={styles.grip}
              data-grip={item.id}
              aria-label={`Reorder “${queueLabel(item)}”, position ${index + 1} of ${items.length}`}
              aria-describedby={hintId}
              onKeyDown={(event) => onGripKey(event, index)}
              onPointerDown={(event) => onPointerDown(event, item.id)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
            >
              <GripVertical aria-hidden size={18} strokeWidth={1.75} />
            </button>
            <button type="button" className={styles.main} onClick={() => onPlay(item)}>
              <span className={styles.number} aria-hidden>
                {index + 1}
              </span>
              <span className={item.title ? styles.title : styles.pending}>{queueLabel(item)}</span>
              <span className={styles.meta}>
                {item.source && <span>{item.source}</span>}
                {item.options.mode === 'summary' ? (
                  <span>Quick listen</span>
                ) : (
                  item.minutes && <span>{item.minutes} min</span>
                )}
              </span>
              {item.problem && <span className={styles.problem}>{item.problem}</span>}
            </button>
            <IconButton
              icon={X}
              label={`Remove “${queueLabel(item)}” from Up next`}
              onClick={() => onRemove(item)}
            />
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="visually-hidden">
        {announcement}
      </p>
    </section>
  )
}
