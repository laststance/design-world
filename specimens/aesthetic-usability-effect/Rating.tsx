import { useId } from 'react'
import type { ReactElement } from 'react'

import {
  RATING_QUESTION,
  RATING_VALUES,
  ratingLabel,
} from './aesthetic-usability-model.ts'
import type { RatingValue } from './aesthetic-usability-model.ts'
import {
  RATING_BUTTON_CLASS,
  RATING_ENDS_CLASS,
  RATING_ROW_CLASS,
} from './class-names.ts'

/** What {@link Rating} reports. */
interface RatingProps {
  /** Called with the number the reader tapped. */
  readonly onRate: (value: RatingValue) => void
}

/**
 * The one question after a run: five numbers from 1 (hard) to 5 (easy), each a button the reader taps once. The page
 * shows nothing about the time or the slips here, and the component is not even given them: it is the specimen's way of
 * asking how it felt before saying how it went.
 *
 * The stage draws it in the Rating phase, and the first number takes the focus when the form leaves.
 *
 * @param props - The handler for a tap.
 * @returns The question and its five buttons.
 *
 * @example
 * ```tsx
 * <Rating onRate={(value) => dispatch({ type: 'rate', value })} />
 * ```
 */
export function Rating({ onRate }: RatingProps): ReactElement {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
      data-aue-rating=""
    >
      <h2 className="text-lg font-semibold text-neutral-50" id={headingId}>
        {RATING_QUESTION}
      </h2>
      <p className="text-sm text-neutral-300">
        Tap one number. Your time and your slips come after it.
      </p>
      <div
        aria-labelledby={headingId}
        className={RATING_ROW_CLASS}
        role="group"
      >
        {RATING_VALUES.map((value) => (
          <button
            aria-label={ratingLabel(value)}
            className={RATING_BUTTON_CLASS}
            data-focus-target={value === 1 ? 'first-rating' : undefined}
            key={value}
            onClick={() => {
              onRate(value)
            }}
            type="button"
          >
            {value}
          </button>
        ))}
      </div>
      <p aria-hidden="true" className={RATING_ENDS_CLASS}>
        <span>1 is hard</span>
        <span>5 is easy</span>
      </p>
    </section>
  )
}
