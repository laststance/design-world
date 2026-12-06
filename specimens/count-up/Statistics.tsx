import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import {
  GRID_CLASS,
  LIVE_CLASS,
  PAGE_CLASS,
  PHASE_WORD_CLASS,
} from './class-names.ts'
import { STATISTICS } from './count-up-model.ts'
import { StateKey } from './StateKey.tsx'
import { StatisticCard } from './StatisticCard.tsx'
import { useCountUp } from './use-count-up.ts'
import type { CountPhase } from './use-count-up.ts'

/** The word the page shows for each phase of the count; it is for the eye only. */
const PHASE_WORDS: Readonly<Record<CountPhase, string>> = {
  waiting: 'Waiting to be seen',
  counting: 'Counting',
  done: 'Finished',
}

/**
 * Count-up, Statistics: four made-up figures of a community garden that count from zero to their totals with an
 * ease-out, once, the first time the group is on the screen. Replay count sends them back to zero and counts again, by
 * mouse, finger or keyboard. A reader who asked for reduced motion finds the totals there from the start. A screen
 * reader finds each total once, and never a step of the count, because the digits on their way are hidden from it. The
 * figures use digits of one width, so that a card never changes size while its number does.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `count-up--statistics`. The state a
 * specimen starts in makes no difference to the count, so it takes no props.
 *
 * @returns The page with the statistics, the Replay control and the key of the states.
 *
 * @example
 * ```tsx
 * <Statistics />
 * ```
 */
export default function Statistics(): ReactElement {
  const count = useCountUp()
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className={LIVE_CLASS}>
          <h1 className="text-xl font-semibold text-neutral-50">
            Statistics that count up
          </h1>
          <p data-specimen-intro className="mt-1 text-sm text-neutral-300">
            The figures count from zero to their totals once, when the group
            first scrolls into view. Replay count runs it again.
          </p>
        </header>
        <section
          aria-labelledby="garden-heading"
          className={`${LIVE_CLASS} flex flex-col gap-3`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              className="text-base font-semibold text-neutral-50"
              id="garden-heading"
            >
              The garden this year
            </h2>
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={PHASE_WORD_CLASS}
                data-count-word=""
              >
                {PHASE_WORDS[count.phase]}
              </span>
              <button
                className={QUIET_BUTTON_CLASS}
                data-specimen-start=""
                onClick={count.replay}
                type="button"
              >
                Replay count
              </button>
            </div>
          </div>
          <ul
            className={GRID_CLASS}
            data-count-phase={count.phase}
            ref={count.watch}
          >
            {STATISTICS.map((statistic) => (
              <StatisticCard
                key={statistic.id}
                progress={count.progress}
                statistic={statistic}
              />
            ))}
          </ul>
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
