import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import styles from './IconButton.module.css'

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: LucideIcon
  label: string
  variant?: 'plain' | 'accent'
  size?: 'md' | 'lg'
}

export function IconButton({
  icon: Icon,
  label,
  variant = 'plain',
  size = 'md',
  className,
  ...rest
}: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={[styles.button, styles[variant], styles[size], className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      <Icon aria-hidden size={size === 'lg' ? 26 : 20} strokeWidth={1.75} />
    </button>
  )
}
