import { useId, useState } from 'react'
import type { ReactElement } from 'react'

import { isOptionalPurpose } from './consent-model.ts'
import type { Purpose } from './consent-model.ts'
import { ConsentSwitch } from './ConsentSwitch.tsx'
import type { Consent } from './use-consent.ts'

/** What {@link PurposeRow} draws. */
interface PurposeRowProps {
  /** The purpose: its name, its sentence and its cookies. */
  readonly purpose: Purpose
  /** The notice's state, whose draft holds the switch, and the way to change it. */
  readonly consent: Consent
  /** Whether the row offers to list the cookies of the purpose; the compact panel does not. */
  readonly hasCookieList?: boolean
  /** Whether the row's switch is where the stage puts the reader's focus when they enter the specimen. */
  readonly isStart?: boolean
}

/** The row of one purpose: a hairline above all but the first, and room for a heading, a sentence and a disclosure. */
const ROW_CLASS = 'grid gap-1 border-t border-neutral-200 py-3 first:border-t-0'

/** The button that shows or hides the cookies of a purpose: a row 40px high (44px on a touch screen) with a turning chevron. */
const DISCLOSE_CLASS =
  'group inline-flex min-h-10 any-pointer-coarse:min-h-11 w-fit min-w-36 items-center gap-1 rounded-md text-sm font-medium text-indigo-800 underline underline-offset-4 hover:text-indigo-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 active:bg-black/10 motion-safe:transition-[background-color,color] motion-safe:duration-150'

/** The chevron of the disclosure: it turns over when the list is open, where motion is welcome. */
const CHEVRON_CLASS =
  'size-4 shrink-0 group-aria-expanded:rotate-180 motion-safe:transition-transform motion-safe:duration-150'

/** The list of a purpose's cookies when it is open: a name and how long the browser keeps each one. */
const COOKIE_LIST_CLASS =
  'grid gap-1 rounded-lg bg-neutral-100 p-3 text-sm text-neutral-800'

/**
 * One purpose of the shop's cookies in the preference layer: its name, a switch, one sentence and, in the full layer,
 * a disclosure that lists the made-up cookies stored for it. The necessary purpose has a switch that is fixed on and
 * says so in words, since it is not up for choice.
 *
 * The preference dialog and the corner panel draw one for each purpose.
 *
 * @param props - The purpose, the notice's state, whether the cookies can be listed and whether the switch is the stage's start.
 * @returns The row, an item of a list.
 *
 * @example
 * ```tsx
 * <PurposeRow consent={consent} purpose={PURPOSES[2]} />
 * ```
 */
export function PurposeRow({
  purpose,
  consent,
  hasCookieList = false,
  isStart = false,
}: PurposeRowProps): ReactElement {
  const { state, dispatch } = consent
  // The necessary purpose has no choice: its switch is fixed on and a press never changes the draft
  const optionalId = isOptionalPurpose(purpose.id) ? purpose.id : null
  const nameId = useId()
  const listId = useId()
  const [isListOpen, setIsListOpen] = useState(false)
  return (
    <li className={ROW_CLASS}>
      <div className="flex items-center justify-between gap-3">
        <h3
          className="text-base leading-snug font-semibold text-neutral-900"
          id={nameId}
        >
          {purpose.name}
        </h3>
        <ConsentSwitch
          isLocked={optionalId === null}
          isOn={optionalId === null || state.draft[optionalId]}
          isStart={isStart}
          labelId={nameId}
          onChange={(isOn) => {
            // Only an optional purpose has a draft to change
            if (optionalId !== null) {
              dispatch({ type: 'setPurpose', id: optionalId, isOn })
            }
          }}
        />
      </div>
      <p className="text-sm leading-relaxed text-pretty text-neutral-700">
        {purpose.summary}
      </p>
      {hasCookieList ? (
        <>
          <button
            aria-controls={listId}
            aria-expanded={isListOpen}
            className={DISCLOSE_CLASS}
            onClick={() => {
              setIsListOpen((wasOpen) => !wasOpen)
            }}
            type="button"
          >
            {isListOpen ? 'Hide cookies' : 'Show cookies'}
            <span className="sr-only">, {purpose.name}</span>
            <svg
              aria-hidden="true"
              className={CHEVRON_CLASS}
              fill="none"
              focusable="false"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 16 16"
            >
              <path d="M4 6l4 4 4-4" />
            </svg>
          </button>
          <ul className={COOKIE_LIST_CLASS} hidden={!isListOpen} id={listId}>
            {purpose.providers.map((provider) => (
              <li key={provider.name}>
                {provider.name}, kept {provider.lasts.toLowerCase()}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </li>
  )
}
