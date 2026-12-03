import styles from './NewsprintBackground.module.css'

// Original filler copy in the style of local news briefs; it is decoration only.
const BRIEFS = [
  [
    'Monsoon rains arrive early along the coast',
    'Fishing boats stayed in harbour for a second day as heavy rain swept the coastal districts. The weather office expects showers to ease by the weekend, though low-lying roads near the river may stay closed until the water recedes.',
  ],
  [
    'City council approves new bus routes',
    'Twelve new routes will connect the outer suburbs to the central market from next month. Councillors said the change would cut journey times for thousands of daily commuters, and asked residents to share feedback during the first six weeks.',
  ],
  [
    'Markets steady ahead of policy meeting',
    'Shares traded in a narrow range as investors waited for the central bank’s decision on interest rates. Analysts expect rates to stay unchanged, with attention on the bank’s outlook for food prices over the coming quarter.',
  ],
  [
    'Library extends evening hours for exam season',
    'The central library will stay open until ten at night for the next two months. Students had asked for more quiet space to study, and volunteers have offered to help staff the reading rooms.',
  ],
  [
    'Local side wins in the final over',
    'A late boundary sealed a three-wicket win in front of a full home crowd. The captain praised the young bowlers, who kept the visitors to a modest total despite a strong start at the top of the order.',
  ],
  [
    'Farmers welcome new cold storage centre',
    'A cold storage centre opened on the edge of town, allowing growers to keep vegetables fresh for longer. Traders said it should steady prices at the wholesale market during the busy harvest months.',
  ],
  [
    'Heritage walk returns to the old quarter',
    'Guided walks through the old quarter resume this Sunday, covering the clock tower, the spice lanes and the restored town hall. Places are free but limited, and organisers recommend arriving early.',
  ],
  [
    'Hospital opens round-the-clock pharmacy',
    'Patients and visitors can now collect medicines at any hour from the district hospital’s new counter. The hospital said the service would reduce queues during the day and help families after late appointments.',
  ],
]

const TEXT = [...BRIEFS, ...BRIEFS, ...BRIEFS]

/** Faint printed columns filling the page edges, like the rest of a newspaper sheet. */
export function NewsprintBackground() {
  return (
    <div className={styles.background} aria-hidden>
      <div className={styles.columns}>
        {TEXT.map(([headline, body], i) => (
          <article key={i} className={styles.brief}>
            <h2 className={styles.headline}>{headline}</h2>
            <p>{body}</p>
          </article>
        ))}
      </div>
    </div>
  )
}
