import { useCallback, useEffect, useState } from 'react'
import styles from './App.module.css'
import { ErrorNotice } from './components/ErrorNotice'
import { HowItWorks } from './components/HowItWorks'
import { NewsprintBackground } from './components/NewsprintBackground'
import { ThemeToggle } from './components/ThemeToggle'
import { CurrentArticle } from './features/convert/CurrentArticle'
import { ListenOptions } from './features/convert/ListenOptions'
import { UrlForm } from './features/convert/UrlForm'
import { useConversion } from './features/convert/useConversion'
import { useListenOptions } from './features/convert/useListenOptions'
import { loadLibrary, removeFromLibrary, saveToLibrary } from './features/library/library'
import type { LibraryItem } from './features/library/library'
import { LibraryList } from './features/library/LibraryList'
import { MiniPlayer } from './features/player/MiniPlayer'
import { NowPlaying } from './features/player/NowPlaying'
import type { QueueItem } from './features/queue/queue'
import { QueueList } from './features/queue/QueueList'
import { useQueue } from './features/queue/useQueue'
import { usePlayer, usePlayerShortcuts, usePlayerState } from './features/player/context'
import { ApiError, getConversion } from './lib/api'

const TODAY = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}).format(new Date())

export default function App() {
  const player = usePlayer()
  const { status, error, current } = usePlayerState()
  const [library, setLibrary] = useState(loadLibrary)
  const [playerOpen, setPlayerOpen] = useState(false)
  const listen = useListenOptions()
  const queue = useQueue()
  usePlayerShortcuts()

  const convert = useConversion(
    useCallback((result) => setLibrary((items) => saveToLibrary(items, result)), []),
  )

  const { remove: removeFromQueue } = queue
  const playFromQueue = useCallback(
    (item: QueueItem) => {
      removeFromQueue(item.id)
      void convert(item.url, item.options)
    },
    [convert, removeFromQueue],
  )

  const nextUp = queue.items[0]
  useEffect(() => {
    player.setArticleEndHandler(nextUp ? () => playFromQueue(nextUp) : null)
    return () => player.setArticleEndHandler(null)
  }, [player, nextUp, playFromQueue])

  const replay = async (item: LibraryItem) => {
    try {
      player.open(await getConversion(item.id), item.url)
      player.play()
    } catch (err) {
      // The cached audio may have expired; converting again rebuilds it.
      if (err instanceof ApiError && err.code === 'not_found')
        void convert(item.url, { voice: item.voice, mode: item.mode ?? 'full' })
      else player.fail({ code: 'replay_failed', message: (err as Error).message })
    }
  }

  const busy = status === 'preparing'

  return (
    <div className={styles.app} data-has-player={current?.article ? '' : undefined}>
      <NewsprintBackground />
      <header className={styles.masthead}>
        <div className={styles.nameplateRow}>
          <p className={styles.dateline}>{TODAY}</p>
          <p className={styles.nameplate}>NewsCast</p>
          <div className={styles.mastheadEnd}>
            <ThemeToggle />
          </div>
        </div>
        <nav className={styles.sections} aria-label="Sections">
          <a href="#listen">Listen</a>
          {queue.items.length > 0 && <a href="#up-next">Up next ({queue.items.length})</a>}
          <a href="#library">Recently converted</a>
          <a href="#how">How it works</a>
        </nav>
      </header>

      <main className={styles.front}>
        <div className={styles.lead}>
          <section id="listen" className={styles.intro} aria-labelledby="intro-heading">
            <p className={styles.kicker}>Listen to the news</p>
            <h1 id="intro-heading" className={styles.headline}>
              Paste a news link. Listen in a minute.
            </h1>
            <p className={styles.lede}>
              NewsCast pulls the story out of the page, leaves the ads and menus behind, and reads
              it to you in a natural voice.
            </p>
            <UrlForm
              onSubmit={(url) => void convert(url, listen.options)}
              onQueue={(url) => queue.add(url, listen.options)}
              busy={busy}
            >
              <ListenOptions
                voices={listen.voices}
                voice={listen.voice}
                onVoiceChange={listen.setVoice}
                quickListenAvailable={listen.quickListenAvailable}
                mode={listen.mode}
                onModeChange={listen.setMode}
              />
            </UrlForm>
          </section>

          {error && <ErrorNotice message={error.message} onDismiss={() => player.dismissError()} />}

          <CurrentArticle onOpenPlayer={() => setPlayerOpen(true)} />

          <HowItWorks />
        </div>

        <aside className={styles.sidebar} aria-label="Your listening">
          <QueueList
            items={queue.items}
            onPlay={playFromQueue}
            onRemove={(item) => queue.remove(item.id)}
            onMove={queue.move}
          />

          <LibraryList
            items={library}
            activeId={current?.id || null}
            onPlay={(item) => void replay(item)}
            onRemove={(item) => setLibrary((items) => removeFromLibrary(items, item.id))}
          />
        </aside>
      </main>

      <MiniPlayer onExpand={() => setPlayerOpen(true)} />
      <NowPlaying open={playerOpen} onClose={() => setPlayerOpen(false)} />
    </div>
  )
}
