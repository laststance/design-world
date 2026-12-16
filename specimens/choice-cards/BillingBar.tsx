import { RadioGroup } from '@base-ui/react/radio-group'
import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { SpinnerIcon } from '../shared/form-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'
import { usePendingTask } from '../shared/use-pending-task.ts'

import {
  BAR_CLASS,
  BENEFITS_CLASS,
  CARDS_CLASS,
  FEATURE_CHECK_CLASS,
  FEATURE_CLASS,
  GROUP_CLASS,
  GROUP_TITLE_CLASS,
  LEAD_CLASS,
  PAY_CLASS,
  PAY_FACE_CLASS,
  SHEET_CLASS,
  STATUS_CLASS,
  TERMS_CLASS,
  TITLE_CLASS,
} from './billing-class-names.ts'
import {
  FEATURE_GROUPS,
  PERIODS,
  billingReducer,
  initialBilling,
  payWords,
  periodOf,
} from './billing-model.ts'
import { BillingCard } from './BillingCard.tsx'
import { BillingStateKey } from './BillingStateKey.tsx'

/** How long the stand-in payment runs, in milliseconds: long enough to see the button say Processing. */
const PAYMENT_MS = 1400

/**
 * Choice cards, Billing period bar: a phone's sheet whose lists of what the plan holds scroll while the bar at its foot
 * stays in reach with the two choices and the pay button. Two cards stand side by side as one Base UI radio group: the
 * yearly card is chosen before the reader does anything and carries a saving badge computed from the two prices, and each
 * card states what the other way of paying would amount to, so that no arithmetic is needed. The pay button states the
 * amount of the chosen card, shows Processing while the stand-in payment runs, and stays where it is; the renewal terms
 * stand in plain text under it before it is pressed. Nothing is charged.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `choice-cards--billing-period-bar`. The state a specimen starts in makes no difference to the sheet, so it takes no props.
 *
 * @returns The page with the sheet, the bar and the key of states.
 *
 * @example
 * ```tsx
 * <BillingBar />
 * ```
 */
export default function BillingBar(): ReactElement {
  const [state, dispatch] = useReducer(
    billingReducer,
    undefined,
    initialBilling,
  )
  // The stand-in payment ends by itself, as a real one would when the bank answers
  usePendingTask(
    state.phase === 'paying',
    () => {
      dispatch({ type: 'finish' })
    },
    PAYMENT_MS,
  )
  const period = periodOf(state.period)
  return (
    // The list's bottom scroll padding is the stuck bar's own inset (0), not the document's 64px: Chromium and WebKit
    // scrolled the pay button out of that padding on each Tab or press, and the list crept 8px under the bar (#1010,
    // `DESIGN.md`, "A Tab stop lies whole inside the window"). No control of the list lies where the bar could cover it.
    <AppScreen mainClassName="scroll-pb-0!">
      <div className="flex min-h-full flex-col">
        <div className={SHEET_CLASS}>
          <div className={BENEFITS_CLASS}>
            <h1 className={TITLE_CLASS}>Orchard Plus</h1>
            <p className={LEAD_CLASS}>Everything in the free plan, and more.</p>
            {FEATURE_GROUPS.map((group) => (
              <section
                aria-labelledby={`group-${group.title}`}
                className={GROUP_CLASS}
                key={group.title}
              >
                <h2 className={GROUP_TITLE_CLASS} id={`group-${group.title}`}>
                  {group.title}
                </h2>
                <ul>
                  {group.features.map((feature) => (
                    <li className={FEATURE_CLASS} key={feature}>
                      {feature}
                      <CheckIcon className={FEATURE_CHECK_CLASS} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <div className={BAR_CLASS}>
            <RadioGroup
              aria-label="Billing period"
              className={CARDS_CLASS}
              onValueChange={(next) => {
                const chosen = PERIODS.find(
                  (candidate) => candidate.id === next,
                )
                // A value that is no period is ignored
                if (chosen !== undefined) {
                  dispatch({ type: 'choose', period: chosen.id })
                }
              }}
              value={state.period}
            >
              {PERIODS.map((candidate) => (
                <BillingCard key={candidate.id} period={candidate} />
              ))}
            </RadioGroup>
            <button
              aria-busy={state.phase === 'paying'}
              className={`${PAY_CLASS} group`}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: 'pay' })
              }}
              type="button"
            >
              <span className={PAY_FACE_CLASS}>
                {state.phase === 'paying' ? (
                  <SpinnerIcon className="size-5" />
                ) : null}
                {payWords(state)}
              </span>
            </button>
            <p className={STATUS_CLASS} role="status">
              {state.phase === 'paid'
                ? `You are on Orchard Plus, ${period.label.toLowerCase()}. A specimen charges nothing.`
                : ''}
            </p>
            <p className={TERMS_CLASS}>
              Renews each {period.unit} until you cancel. Cancel at any time in
              settings. You are charged when you pay, and your plan starts at
              once.
            </p>
          </div>
        </div>
        <div className="p-3 md:p-4">
          <BillingStateKey />
        </div>
      </div>
    </AppScreen>
  )
}
