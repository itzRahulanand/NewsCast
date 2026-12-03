import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { apiUrl } from '../../lib/api'
import { ChunkedPlayer } from './ChunkedPlayer'
import { PlayerContext } from './context'

const RATE_KEY = 'newscast:rate'

function savedRate(): number {
  const rate = Number(localStorage.getItem(RATE_KEY))
  return rate >= 0.75 && rate <= 2 ? rate : 1
}

export function PlayerProvider({
  children,
  player,
}: {
  children: ReactNode
  player?: ChunkedPlayer
}) {
  const [instance] = useState(() => player ?? new ChunkedPlayer(new Audio(), apiUrl, savedRate()))

  useEffect(
    () =>
      instance.subscribe(() => localStorage.setItem(RATE_KEY, String(instance.getSnapshot().rate))),
    [instance],
  )

  return <PlayerContext.Provider value={instance}>{children}</PlayerContext.Provider>
}
