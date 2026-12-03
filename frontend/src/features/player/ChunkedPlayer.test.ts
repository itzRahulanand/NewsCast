import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ARTICLE_EVENT, CHUNKS, FakeAudio } from '../../test/fixtures'
import { ChunkedPlayer } from './ChunkedPlayer'

const FULL = '/api/v1/audio/x.mp3'

describe('ChunkedPlayer', () => {
  let audio: FakeAudio
  let player: ChunkedPlayer

  beforeEach(() => {
    audio = new FakeAudio()
    player = new ChunkedPlayer(audio.asElement())
    player.begin(ARTICLE_EVENT.article.url)
    player.receiveArticle(ARTICLE_EVENT)
  })

  it('starts playing as soon as the first chunk arrives', () => {
    expect(player.getSnapshot().status).toBe('generating')
    player.receiveChunk(CHUNKS[0])
    expect(audio.src).toBe(CHUNKS[0].audio_url)
    expect(audio.paused).toBe(false)
  })

  it('reports global position across chunks', () => {
    player.receiveChunk(CHUNKS[0])
    player.receiveChunk(CHUNKS[1])
    audio.emit('ended')
    expect(audio.src).toBe(CHUNKS[1].audio_url)
    audio.currentTime = 3
    audio.emit('timeupdate')
    expect(player.getSnapshot().position).toBe(13)
  })

  it('waits for the next chunk, then resumes on its own', () => {
    player.receiveChunk(CHUNKS[0])
    audio.emit('ended')
    expect(player.getSnapshot()).toMatchObject({ buffering: true, playing: true, position: 10 })
    player.receiveChunk(CHUNKS[1])
    expect(audio.src).toBe(CHUNKS[1].audio_url)
    expect(audio.plays).toBeGreaterThanOrEqual(2)
  })

  it('seeks into another chunk with an offset applied after metadata loads', () => {
    player.receiveChunk(CHUNKS[0])
    player.receiveChunk(CHUNKS[1])
    player.seek(14)
    expect(audio.src).toBe(CHUNKS[1].audio_url)
    audio.emit('loadedmetadata')
    expect(audio.currentTime).toBe(4)
    expect(player.getSnapshot().position).toBe(14)
  })

  it('never seeks past the audio that exists', () => {
    player.receiveChunk(CHUNKS[0])
    player.skip(60)
    expect(player.getSnapshot().position).toBeLessThan(10)
  })

  it('switches to the full file at the next chunk boundary once done', () => {
    player.receiveChunk(CHUNKS[0])
    player.receiveChunk(CHUNKS[1])
    player.finish({ download_url: FULL, duration: 20 })
    expect(audio.src).toBe(CHUNKS[0].audio_url)
    audio.emit('ended')
    expect(audio.src).toBe(FULL)
    audio.emit('loadedmetadata')
    expect(audio.currentTime).toBe(10)
  })

  it('pause stops audio and clears the playing intent', () => {
    player.receiveChunk(CHUNKS[0])
    player.toggle()
    expect(audio.paused).toBe(true)
    expect(player.getSnapshot().playing).toBe(false)
  })

  it('keeps partial audio playable when generation fails midway', () => {
    player.receiveChunk(CHUNKS[0])
    player.fail({ code: 'tts_failed', message: 'The voice service didn’t respond.' })
    const state = player.getSnapshot()
    expect(state.error?.code).toBe('tts_failed')
    expect(state.current?.chunks).toHaveLength(1)
  })

  it('clears the player when nothing could be converted', () => {
    const fresh = new ChunkedPlayer(new FakeAudio().asElement())
    fresh.begin('https://news.example.com/')
    fresh.fail({ code: 'site_blocked', message: 'Blocked.' })
    expect(fresh.getSnapshot()).toMatchObject({ current: null, playing: false, status: 'error' })
  })

  it('applies playback rate to every new source', () => {
    player.setRate(1.5)
    player.receiveChunk(CHUNKS[0])
    expect(audio.playbackRate).toBe(1.5)
  })

  it('reports the end of the article so the next one can start', () => {
    const ended = vi.fn()
    player.setArticleEndHandler(ended)
    player.receiveChunk(CHUNKS[0])
    audio.emit('ended')
    expect(ended).not.toHaveBeenCalled()
    player.receiveChunk(CHUNKS[1])
    player.finish({ download_url: FULL, duration: 20 })
    audio.emit('ended')
    expect(audio.src).toBe(FULL)
    audio.emit('ended')
    expect(ended).toHaveBeenCalledOnce()
  })
})
