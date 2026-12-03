import { useEffect, useState } from 'react'
import { getFeatures, getVoices } from '../../lib/api'
import type { ListenMode, ListenOptions, Voice } from '../../lib/types'

const VOICE_KEY = 'newscast:voice'
const MODE_KEY = 'newscast:mode'

/** Voice and Quick listen choices, remembered on this device. */
export function useListenOptions() {
  const [voices, setVoices] = useState<Voice[]>([])
  const [quickListenAvailable, setQuickListenAvailable] = useState(false)
  const [voice, setVoice] = useState(() => localStorage.getItem(VOICE_KEY) ?? '')
  const [mode, setMode] = useState<ListenMode>(() =>
    localStorage.getItem(MODE_KEY) === 'summary' ? 'summary' : 'full',
  )

  useEffect(() => {
    // Without these the app still works: the server picks its default voice and full mode.
    getVoices()
      .then((result) => {
        setVoices(result.voices)
        setVoice((saved) => (result.voices.some((v) => v.id === saved) ? saved : result.default))
      })
      .catch(() => undefined)
    getFeatures()
      .then((features) => setQuickListenAvailable(features.quick_listen))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (voice) localStorage.setItem(VOICE_KEY, voice)
    localStorage.setItem(MODE_KEY, mode)
  }, [voice, mode])

  const options: ListenOptions = {
    voice: voice || undefined,
    mode: quickListenAvailable ? mode : 'full',
  }
  return { voices, quickListenAvailable, voice, setVoice, mode, setMode, options }
}
