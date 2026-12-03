import styles from './HowItWorks.module.css'

const STEPS = [
  {
    title: 'Paste a link',
    text: 'Almost any news site works, and Google News links are followed to the publisher.',
  },
  {
    title: 'Audio starts in seconds',
    text: 'NewsCast keeps the story, drops the ads and menus, and prepares the rest while you listen.',
  },
  {
    title: 'Listen your way',
    text: 'Change the speed, tap a sentence to jump to it, queue more stories or download the MP3.',
  },
]

/** The three steps from link to listening. */
export function HowItWorks() {
  return (
    <section id="how" className={styles.section} aria-labelledby="how-heading">
      <h2 id="how-heading" className={styles.heading}>
        How it works
      </h2>
      <ol className={styles.steps}>
        {STEPS.map((step, index) => (
          <li key={step.title} className={styles.step}>
            <span className={styles.number} aria-hidden>
              {index + 1}
            </span>
            <h3 className={styles.title}>{step.title}</h3>
            <p className={styles.text}>{step.text}</p>
          </li>
        ))}
      </ol>
      <p className={styles.note}>
        Pages behind a paywall or a login can’t be read. Audio is made only when you ask for it and
        isn’t published anywhere.
      </p>
    </section>
  )
}
