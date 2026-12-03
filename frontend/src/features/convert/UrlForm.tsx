import { Link2 } from 'lucide-react'
import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import styles from './UrlForm.module.css'
import { validateArticleUrl } from './validateUrl'

interface Props {
  onSubmit: (url: string) => void
  /** Save the link to the queue instead of playing it now. */
  onQueue?: (url: string) => void
  busy?: boolean
  children?: ReactNode
}

export function UrlForm({ onSubmit, onQueue, busy = false, children }: Props) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const errorId = useId()

  const validated = () => {
    const result = validateArticleUrl(value)
    setError('error' in result ? result.error : null)
    return 'url' in result ? result.url : null
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const url = validated()
    if (url) onSubmit(url)
  }

  const queue = () => {
    const url = validated()
    if (!url || !onQueue) return
    onQueue(url)
    setValue('')
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label htmlFor={inputId} className="visually-hidden">
        Article link
      </label>
      <div className={styles.row}>
        <div className={styles.field} data-invalid={error ? '' : undefined}>
          <Link2 aria-hidden size={20} strokeWidth={1.75} className={styles.fieldIcon} />
          <input
            id={inputId}
            className={styles.input}
            type="url"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Paste a news link"
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              if (error) setError(null)
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
          />
          <button type="submit" className={styles.submit} disabled={busy}>
            {busy ? 'Preparing…' : 'Listen'}
          </button>
        </div>
        {onQueue && (
          <button type="button" className={styles.secondary} onClick={queue}>
            Listen later
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
      {children}
    </form>
  )
}
