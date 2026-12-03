import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import styles from './UrlForm.module.css'
import { validateArticleUrl } from './validateUrl'

interface Props {
  onSubmit: (url: string) => void
  busy?: boolean
}

export function UrlForm({ onSubmit, busy = false }: Props) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const errorId = useId()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const result = validateArticleUrl(value)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    onSubmit(result.url)
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label htmlFor={inputId} className="visually-hidden">
        Article link
      </label>
      <div className={styles.row}>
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
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </form>
  )
}
