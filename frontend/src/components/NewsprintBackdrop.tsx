import styles from './NewsprintBackdrop.module.css'

// A deterministic generator so the page looks the same on every load.
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

const random = seeded(7)

/** Halftone "photo": dot size follows a soft light source, like a printed news picture. */
const DOTS = Array.from({ length: 26 * 18 }, (_, i) => {
  const col = i % 26
  const row = Math.floor(i / 26)
  const light = Math.hypot((col - 17) / 12, (row - 6) / 9)
  const shade = Math.min(1, 0.25 + light * 0.75 - (row > 12 ? 0.3 : 0))
  return { x: 24 + col * 12, y: 236 + row * 12, r: Math.max(0.6, shade * 5.2) }
})

/** Text columns, with short last lines where paragraphs end. */
function column(x: number, top: number, lines: number, width: number) {
  return Array.from({ length: lines }, (_, i) => {
    const ends = random() < 0.14
    return { x, y: top + i * 15, w: ends ? width * (0.3 + random() * 0.4) : width - random() * 8 }
  })
}

const LINES = [
  ...column(352, 236, 14, 224),
  ...column(352, 470, 8, 224),
  ...column(24, 470, 16, 148),
  ...column(188, 470, 16, 148),
  ...column(24, 730, 6, 148),
  ...column(188, 730, 6, 148),
  ...column(352, 610, 12, 224),
]

/** A faded front page in the corner of the page: the "news" in the background. */
export function NewsprintBackdrop() {
  return (
    <div className={styles.backdrop} aria-hidden>
      <svg viewBox="0 0 600 820" className={styles.page}>
        <rect x="24" y="22" width="552" height="34" />
        <rect x="24" y="68" width="552" height="2" />
        <rect x="24" y="74" width="552" height="1" />
        <rect x="24" y="100" width="520" height="26" />
        <rect x="24" y="136" width="400" height="26" />
        <rect x="24" y="182" width="300" height="9" />
        <rect x="24" y="198" width="240" height="9" />
        {DOTS.map((dot, i) => (
          <circle key={i} cx={dot.x} cy={dot.y} r={dot.r} />
        ))}
        <rect x="352" y="446" width="160" height="12" />
        {LINES.map((line, i) => (
          <rect key={`l${i}`} x={line.x} y={line.y} width={line.w} height="6" />
        ))}
      </svg>
    </div>
  )
}
