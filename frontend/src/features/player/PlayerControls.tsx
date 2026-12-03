import { LoaderCircle, Pause, Play, RotateCcw, RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton } from '../../components/IconButton'
import { PLAYBACK_RATES } from './ChunkedPlayer'
import { usePlayer, usePlayerState } from './context'
import styles from './PlayerControls.module.css'

export function PlayButton({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const player = usePlayer()
  const { playing, buffering, current } = usePlayerState()
  const waiting = playing && (buffering || !current?.chunks.length)
  return (
    <IconButton
      icon={waiting ? LoaderCircle : playing ? Pause : Play}
      label={playing ? 'Pause' : 'Play'}
      variant="accent"
      size={size}
      className={waiting ? styles.spinning : undefined}
      aria-busy={waiting || undefined}
      onClick={() => player.toggle()}
    />
  )
}

export function SkipButtons({ children }: { children: ReactNode }) {
  const player = usePlayer()
  const { current } = usePlayerState()
  const disabled = !current?.chunks.length
  return (
    <div className={styles.transport}>
      <IconButton
        icon={RotateCcw}
        label="Back 15 seconds"
        disabled={disabled}
        onClick={() => player.skip(-15)}
      />
      {children}
      <IconButton
        icon={RotateCw}
        label="Forward 15 seconds"
        disabled={disabled}
        onClick={() => player.skip(15)}
      />
    </div>
  )
}

export function SpeedButton() {
  const player = usePlayer()
  const { rate } = usePlayerState()
  const next =
    PLAYBACK_RATES[
      ((PLAYBACK_RATES as readonly number[]).indexOf(rate) + 1) % PLAYBACK_RATES.length
    ]
  return (
    <button
      type="button"
      className={styles.speed}
      onClick={() => player.setRate(next)}
      aria-label={`Playback speed ${rate}×. Change to ${next}×`}
    >
      {rate}×
    </button>
  )
}
