import { createContext, useContext, useEffect, useSyncExternalStore } from 'react'
import type { ChunkedPlayer } from './ChunkedPlayer'

export const PlayerContext = createContext<ChunkedPlayer | null>(null)

export function usePlayer(): ChunkedPlayer {
  const player = useContext(PlayerContext)
  if (!player) throw new Error('usePlayer must be used inside <PlayerProvider>')
  return player
}

export function usePlayerState() {
  const player = usePlayer()
  return useSyncExternalStore(player.subscribe, player.getSnapshot)
}

/** Space toggles playback, arrows skip 15s — unless the user is typing. */
export function usePlayerShortcuts() {
  const player = usePlayer()
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (!player.getSnapshot().current?.chunks.length) return
      if (event.key === ' ') player.toggle()
      else if (event.key === 'ArrowLeft') player.skip(-15)
      else if (event.key === 'ArrowRight') player.skip(15)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [player])
}
