import { Radio } from '@base-ui/react/radio'
import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  BADGE_CLASS,
  CARD_CLASS,
  CARD_TOP_CLASS,
  EQUIVALENT_CLASS,
  MARKER_CLASS,
  PERIOD_CLASS,
  PRICE_CLASS,
} from './billing-class-names.ts'
import { equivalentLine, formatMoney, savingPercent } from './billing-model.ts'
import type { Period } from './billing-model.ts'

/** What {@link BillingCard} draws. */
interface BillingCardProps {
  /** The period the card stands for. */
  readonly period: Period
}

/**
 * One plan card: a Base UI radio whose whole face is the target. It says the period, shows what is really charged in
 * large type, and under it what the other way of paying would amount to, so that the reader needs no arithmetic. The
 * yearly card carries a saving badge that is computed from the two prices. The chosen card has a border, a tint and a
 * drawn check, so that choice is never colour alone.
 *
 * {@link BillingBar} puts one for each period in the bar.
 *
 * @param props - The period.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <BillingCard period={{ id: 'yearly', label: 'Yearly', cents: 8400, unit: 'year' }} />
 * ```
 */
export function BillingCard({ period }: BillingCardProps): ReactElement {
  return (
    <Radio.Root className={CARD_CLASS} value={period.id}>
      <span className={CARD_TOP_CLASS}>
        <span className={PERIOD_CLASS}>{period.label}</span>
        {period.id === 'yearly' ? (
          <span className={BADGE_CLASS}>Save {savingPercent()}%</span>
        ) : null}
      </span>
      <span className={PRICE_CLASS}>
        {formatMoney(period.cents)} / {period.unit}
      </span>
      <span className={EQUIVALENT_CLASS}>{equivalentLine(period.id)}</span>
      <Radio.Indicator
        className={MARKER_CLASS}
        render={(props) => (
          <span {...props}>
            <CheckIcon className="size-4" />
          </span>
        )}
      />
    </Radio.Root>
  )
}
