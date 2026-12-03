import { useCallback, useState } from 'react'
import styles from './App.module.css'
import { ErrorNotice } from './components/ErrorNotice'
import { ThemeToggle } from './components/ThemeToggle'
import { CurrentArticle } from './features/convert/CurrentArticle'
import { UrlForm } from './features/convert/UrlForm'
import { useConversion } from './features/convert/useConversion'
import { loadLibrary, removeFromLibrary, saveToLibrary } from './features/library/library'
import type { LibraryItem } from './features/library/library'
import { LibraryList } from './features/library/LibraryList'
import { MiniPlayer } from './features/player/MiniPlayer'
import { NowPlaying } from './features/player/NowPlaying'
import { usePlayer, usePlayerShortcuts, usePlayerState } from './features/player/context'
import { ApiError, getConversion } from './lib/api'

export default function App() {
  const player = usePlayer()
  const { status, error, current } = usePlayerState()
  const [library, setLibrary] = useState(loadLibrary)
  const [playerOpen, setPlayerOpen] = useState(false)
  usePlayerShortcuts()

  const convert = useConversion(
    useCallback((result) => setLibrary((items) => saveToLibrary(items, result)), []),
  )

  const replay = async (item: LibraryItem) => {
    try {
      player.open(await getConversion(item.id), item.url)
      player.play()
    } catch (err) {
      // The cached audio may have expired; converting again rebuilds it.
      if (err instanceof ApiError && err.code === 'not_found') void convert(item.url, item.voice)
      else player.fail({ code: 'replay_failed', message: (err as Error).message })
    }
  }

  const busy = status === 'preparing'

  return (
    <div className={styles.app} data-has-player={current?.article ? '' : undefined}>
      <header className={styles.header}>
        <p className={styles.wordmark}>NewsCast</p>
        <ThemeToggle />
      </header>

      <main className={styles.main}>
        <section className={styles.intro} aria-labelledby="intro-heading">
          <h1 id="intro-heading" className={styles.headline}>
            Paste a news link. Listen in a minute.
          </h1>
          <p className={styles.lede}>
            NewsCast pulls the story out of the page, leaves the ads and menus behind, and reads it
            to you in a natural voice.
          </p>
          <UrlForm onSubmit={(url) => void convert(url)} busy={busy} />
        </section>

        {error && <ErrorNotice message={error.message} onDismiss={() => player.dismissError()} />}

        <CurrentArticle onOpenPlayer={() => setPlayerOpen(true)} />

        <LibraryList
          items={library}
          activeId={current?.id || null}
          onPlay={(item) => void replay(item)}
          onRemove={(item) => setLibrary((items) => removeFromLibrary(items, item.id))}
        />
      </main>

      <MiniPlayer onExpand={() => setPlayerOpen(true)} />
      <NowPlaying open={playerOpen} onClose={() => setPlayerOpen(false)} />
    </div>
  )
}
