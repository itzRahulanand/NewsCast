import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ARTICLE_EVENT, CHUNKS, FakeAudio } from '../../test/fixtures'
import { ChunkedPlayer } from './ChunkedPlayer'
import { usePlayerState } from './context'
import { PlayButton, SkipButtons, SpeedButton } from './PlayerControls'
import { PlayerProvider } from './PlayerProvider'
import { Transcript } from './Transcript'

function TranscriptHarness() {
  const { current, position } = usePlayerState()
  return current ? <Transcript current={current} position={position} /> : null
}

describe('player UI', () => {
  let audio: FakeAudio
  let player: ChunkedPlayer

  beforeEach(() => {
    localStorage.clear()
    audio = new FakeAudio()
    player = new ChunkedPlayer(audio.asElement())
    player.begin(ARTICLE_EVENT.article.url)
    player.receiveArticle(ARTICLE_EVENT)
    player.receiveChunk(CHUNKS[0])
    player.receiveChunk(CHUNKS[1])
  })

  const renderWithPlayer = (ui: React.ReactNode) =>
    render(<PlayerProvider player={player}>{ui}</PlayerProvider>)

  it('toggles between pause and play', async () => {
    renderWithPlayer(<PlayButton />)
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
    expect(audio.paused).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(audio.paused).toBe(false)
  })

  it('skips 15 seconds each way', async () => {
    const skip = vi.spyOn(player, 'skip')
    renderWithPlayer(
      <SkipButtons>
        <span />
      </SkipButtons>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Forward 15 seconds' }))
    await userEvent.click(screen.getByRole('button', { name: 'Back 15 seconds' }))
    expect(skip.mock.calls).toEqual([[15], [-15]])
  })

  it('cycles playback speed and remembers it', async () => {
    renderWithPlayer(<SpeedButton />)
    await userEvent.click(screen.getByRole('button', { name: /Playback speed 1×/ }))
    expect(screen.getByRole('button', { name: /Playback speed 1.25×/ })).toBeInTheDocument()
    expect(audio.playbackRate).toBe(1.25)
    expect(localStorage.getItem('newscast:rate')).toBe('1.25')
  })

  it('highlights the sentence being read and keeps paragraphs', () => {
    renderWithPlayer(<TranscriptHarness />)
    expect(document.querySelectorAll('p')).toHaveLength(2)
    expect(screen.getByText('First sentence here.')).toHaveAttribute('aria-current', 'true')

    act(() => {
      audio.currentTime = 5
      audio.emit('timeupdate')
    })
    expect(screen.getByText('Second one.')).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('First sentence here.')).not.toHaveAttribute('aria-current')
  })

  it('seeks to a sentence when it is clicked', async () => {
    const seek = vi.spyOn(player, 'seek')
    renderWithPlayer(<TranscriptHarness />)
    await userEvent.click(screen.getByText('Fourth.'))
    expect(seek).toHaveBeenCalledWith(15)
  })
})
