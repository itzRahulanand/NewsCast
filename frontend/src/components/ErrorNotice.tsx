import { CircleAlert, X } from 'lucide-react'
import styles from './ErrorNotice.module.css'

interface Props {
  message: string
  onDismiss?: () => void
}

export function ErrorNotice({ message, onDismiss }: Props) {
  return (
    <div role="alert" className={styles.notice}>
      <CircleAlert aria-hidden size={20} strokeWidth={1.75} className={styles.icon} />
      <p className={styles.message}>{message}</p>
      {onDismiss && (
        <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Dismiss">
          <X aria-hidden size={18} strokeWidth={1.75} />
        </button>
      )}
    </div>
  )
}
