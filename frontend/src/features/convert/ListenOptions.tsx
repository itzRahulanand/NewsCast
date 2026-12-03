import { useId } from 'react'
import type { ListenMode, Voice } from '../../lib/types'
import styles from './ListenOptions.module.css'

interface Props {
  voices: Voice[]
  voice: string
  onVoiceChange: (voice: string) => void
  quickListenAvailable: boolean
  mode: ListenMode
  onModeChange: (mode: ListenMode) => void
}

function byLanguage(voices: Voice[]): [string, Voice[]][] {
  const groups = new Map<string, Voice[]>()
  for (const voice of voices)
    groups.set(voice.language, [...(groups.get(voice.language) ?? []), voice])
  return [...groups]
}

export function ListenOptions({
  voices,
  voice,
  onVoiceChange,
  quickListenAvailable,
  mode,
  onModeChange,
}: Props) {
  const voiceId = useId()
  const hintId = useId()
  if (voices.length === 0 && !quickListenAvailable) return null

  return (
    <div className={styles.options}>
      {voices.length > 0 && (
        <div className={styles.field}>
          <label htmlFor={voiceId} className={styles.label}>
            Voice
          </label>
          <select
            id={voiceId}
            className={styles.select}
            value={voice}
            onChange={(event) => onVoiceChange(event.target.value)}
          >
            {byLanguage(voices).map(([language, group]) => (
              <optgroup key={language} label={language}>
                {group.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}, {language}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}
      {quickListenAvailable && (
        <label className={styles.toggle}>
          <input
            type="checkbox"
            className={styles.checkbox}
            checked={mode === 'summary'}
            onChange={(event) => onModeChange(event.target.checked ? 'summary' : 'full')}
            aria-describedby={hintId}
          />
          <span>
            Quick listen{' '}
            <span id={hintId} className={styles.hint}>
              a 2-minute summary
            </span>
          </span>
        </label>
      )}
    </div>
  )
}
