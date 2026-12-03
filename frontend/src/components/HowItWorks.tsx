import styles from './HowItWorks.module.css'

/** Plain-language notes on what NewsCast does, set in newspaper columns. */
export function HowItWorks() {
  return (
    <section className={styles.section} aria-labelledby="how-heading">
      <h2 id="how-heading" className={styles.heading}>
        How it works
      </h2>
      <div className={styles.columns}>
        <p>
          Paste a link from almost any news site, or a Google News link, and NewsCast follows it to
          the publisher. It keeps the headline, byline and story, and drops the ads, menus and
          related links.
        </p>
        <p>
          The first minute of audio is ready in seconds and the rest is prepared while you listen.
          Change the speed, skip 15 seconds either way, or tap any sentence in the transcript to
          jump to it.
        </p>
        <p>
          Save links with Listen later and they play one after another. Finished articles stay in
          Recently converted, ready to replay or download as an MP3.
        </p>
        <p>
          Pages behind a paywall or a login can’t be read. Audio is made only when you ask for it
          and isn’t published anywhere.
        </p>
      </div>
    </section>
  )
}
