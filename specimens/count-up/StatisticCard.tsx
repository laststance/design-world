import type { ReactElement } from 'react'

import {
  CARD_CLASS,
  COUNTING_DIGITS_CLASS,
  FIGURE_CLASS,
  LABEL_CLASS,
  ROOM_CLASS,
} from './class-names.ts'
import { formatCount, valueAt } from './count-up-model.ts'
import type { Statistic } from './count-up-model.ts'

/** What {@link StatisticCard} draws. */
interface StatisticCardProps {
  /** The statistic: its label and its total. */
  readonly statistic: Statistic
  /** The share of the count that is done, from 0 to 1. */
  readonly progress: number
}

/**
 * One statistic: the label, and the figure with the total for a screen reader and the digits on their way for the eye.
 * The total is the only text a screen reader finds; the digits that change are hidden from it, so that no step of the
 * count is ever announced and the accessibility tree is the same at every moment. An invisible copy of the total holds
 * the figure's width, so that the card never changes size while the count runs.
 *
 * The label comes first in the page's order and is drawn under the figure (`flex-col-reverse`), so that a screen reader
 * hears "Seedlings planted, 1,248".
 *
 * The statistics specimen draws one for each statistic.
 *
 * @param props - The statistic and the progress of the count.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <StatisticCard progress={0.5} statistic={{ id: 'seedlings', label: 'Seedlings planted', end: 1248, decimals: 0 }} />
 * ```
 */
export function StatisticCard({
  statistic,
  progress,
}: StatisticCardProps): ReactElement {
  const total = formatCount(statistic.end, statistic.decimals)
  return (
    <li className={CARD_CLASS} data-statistic={statistic.id}>
      <span className={LABEL_CLASS}>{statistic.label}</span>
      <span className={FIGURE_CLASS}>
        <span className="sr-only">{total}</span>
        <span aria-hidden="true" className={ROOM_CLASS}>
          {total}
        </span>
        <span
          aria-hidden="true"
          className={COUNTING_DIGITS_CLASS}
          data-count-digits=""
        >
          {formatCount(valueAt(progress, statistic.end), statistic.decimals)}
        </span>
      </span>
    </li>
  )
}
