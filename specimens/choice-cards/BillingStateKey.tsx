import type { ReactElement } from 'react'

import { SpinnerIcon } from '../shared/form-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BADGE_CLASS,
  CARD_TOP_CLASS,
  EQUIVALENT_CLASS,
  MARKER_CLASS,
  PERIOD_CLASS,
  PRICE_CLASS,
  SAMPLE_CARD_CHOSEN_CLASS,
  SAMPLE_CARD_FOCUS_CLASS,
  SAMPLE_CARD_HOVER_CLASS,
  SAMPLE_PAY_BUSY_CLASS,
  SAMPLE_PAY_CLASS,
} from './billing-class-names.ts'
import {
  PERIODS,
  equivalentLine,
  formatMoney,
  savingPercent,
} from './billing-model.ts'
import type { PeriodId } from './billing-model.ts'

/** What {@link SampleCardBody} draws. */
interface SampleCardBodyProps {
  /** The card the sample shows. */
  readonly id: PeriodId
}

/**
 * Draws the inside of one plan card held still for the key. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - Which card.
 * @returns The sample's parts.
 *
 * @example
 * ```tsx
 * <SampleCardBody id="yearly" />
 * ```
 */
function SampleCardBody({ id }: SampleCardBodyProps): ReactElement {
  const period = PERIODS.find((candidate) => candidate.id === id)
  return (
    <>
      <span className={CARD_TOP_CLASS}>
        <span className={PERIOD_CLASS}>{period?.label}</span>
        {id === 'yearly' ? (
          <span className={BADGE_CLASS}>Save {savingPercent()}%</span>
        ) : null}
      </span>
      <span className={PRICE_CLASS}>
        {formatMoney(period?.cents ?? 0)} / {period?.unit}
      </span>
      <span className={EQUIVALENT_CLASS}>{equivalentLine(id)}</span>
    </>
  )
}

/** The states of the bar that a reader reaches only by acting, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'yearly',
    name: 'Yearly chosen',
    description:
      'Chosen before the reader does anything. A badge names the saving, and the large type is what is really charged.',
    sample: (
      <div className={SAMPLE_CARD_CHOSEN_CLASS}>
        <SampleCardBody id="yearly" />
        <span className={MARKER_CLASS}>
          <CheckIcon className="size-4" />
        </span>
      </div>
    ),
  },
  {
    id: 'monthly',
    name: 'Monthly chosen',
    description:
      'The border, the tint and the check move to the other card, and the amount on the button changes with them.',
    sample: (
      <div className={SAMPLE_CARD_CHOSEN_CLASS}>
        <SampleCardBody id="monthly" />
        <span className={MARKER_CLASS}>
          <CheckIcon className="size-4" />
        </span>
      </div>
    ),
  },
  {
    id: 'hover',
    name: 'Card under the pointer',
    description: 'A lighter ground. A tap on a phone leaves nothing lit.',
    sample: (
      <div className={SAMPLE_CARD_HOVER_CLASS}>
        <SampleCardBody id="monthly" />
      </div>
    ),
  },
  {
    id: 'focus',
    name: 'Card with the keyboard',
    description:
      'The white ring stands round the whole card. The arrow keys move between the two cards and choose as they go.',
    sample: (
      <div className={SAMPLE_CARD_FOCUS_CLASS}>
        <SampleCardBody id="monthly" />
      </div>
    ),
  },
  {
    id: 'paying',
    name: 'Pay pressed, processing',
    description:
      'The button dims, shows a spinner and says Processing. It stays in its place, and a second press starts nothing.',
    sample: (
      <div className="grid gap-2">
        <span className={SAMPLE_PAY_CLASS}>Upgrade and pay $84</span>
        <span className={SAMPLE_PAY_BUSY_CLASS}>
          <SpinnerIcon className="size-5" />
          Processing
        </span>
      </div>
    ),
  },
]

/**
 * The key of the Choice cards specimen with a billing bar: each state a reader reaches only by choosing or paying, held
 * still and named. Each sample is a picture, with nothing in it that takes focus.
 *
 * Drawn under the bar by {@link BillingBar}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <BillingStateKey />
 * ```
 */
export function BillingStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Each look the bar takes, held still. The live bar above is the real thing."
      states={NAMED_STATES}
    />
  )
}
