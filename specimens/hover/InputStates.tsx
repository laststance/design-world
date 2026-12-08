import { useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  EYEBROW_CLASS,
  PAGE_COLUMN_CLASS,
  STATUS_PANEL_CLASS,
} from '../shared/transport-class-names.ts'

import {
  CARD_GRID_CLASS,
  CHOICE_ROW_CLASS,
  QUERY_CLASS,
  REPORT_ROW_CLASS,
  RULE_NOTE_CLASS,
  VALUE_PILL_CLASS,
} from './class-names.ts'
import {
  CARD_STATE_NAMES,
  REST_INTERACTION,
  REVEAL_WORDS,
  cardStateOf,
  describeCapabilities,
  interactionReducer,
  modeFor,
  revealReasonOf,
  verdictOf,
} from './hover-model.ts'
import type { PreviewChoice } from './hover-model.ts'
import { StateKey } from './StateKey.tsx'
import { TrailCard } from './TrailCard.tsx'
import type { Trail } from './TrailCard.tsx'
import { useInputCapabilities } from './use-input-capabilities.ts'

/** The trail of the live card: made up, with details that a hover would reveal. */
const OPEN_TRAIL: Trail = {
  name: 'Heron Marsh loop',
  meta: '6 km, easy, about 2 hours',
  details: 'Boardwalk all the way. Benches every 500 m. Closes at dusk.',
}

/** The trail of the disabled card: its reason is on the card and never behind hover. */
const CLOSED_TRAIL: Trail = {
  name: 'Cliff Steps',
  meta: '3 km, steep, closed',
  details: 'Closed until spring while the stairs are repaired.',
}

/** The three previews the reader can pick, with the words of each button. */
const CHOICES: ReadonlyArray<{
  readonly choice: PreviewChoice
  readonly label: string
}> = [
  { choice: 'device', label: 'This device' },
  { choice: 'pointer', label: 'Mouse or pen' },
  { choice: 'touch', label: 'Touch, no hover' },
]

/**
 * Hover: the input state of a pointer resting on something, shown on one card. The page prints what the device itself
 * says (`hover`, `any-hover`, `pointer` and `any-pointer`, read live), lets the reader judge the card as a mouse or as
 * a finger, and shows each state the card has: rest, hover, focus, press, touch with no hover, and disabled. The
 * details that a hover reveals are also shown by the keyboard focus, and on touch they are on the page all the time,
 * because hover never carries information alone. A key under the cards names the six states.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `hover--input-states`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its report, its cards and its key.
 *
 * @example
 * ```tsx
 * <InputStates />
 * ```
 */
export default function InputStates(): ReactElement {
  const capabilities = useInputCapabilities()
  const [choice, setChoice] = useState<PreviewChoice>('device')
  const [openedTrail, setOpenedTrail] = useState('')
  const [interaction, dispatch] = useReducer(
    interactionReducer,
    REST_INTERACTION,
  )
  const mode = modeFor(choice, capabilities)
  const state = cardStateOf(mode, interaction, false)
  const reason = revealReasonOf(mode, interaction)

  return (
    <AppScreen>
      <div className={PAGE_COLUMN_CLASS}>
        <header data-specimen-head="">
          <p className={EYEBROW_CLASS}>Input states</p>
          <h1 className="text-2xl font-semibold text-neutral-50">Hover</h1>
          <p
            data-specimen-intro
            className="mt-2 max-w-[572px] text-sm text-neutral-300"
          >
            Hover is a pointer resting on something without pressing it. Move a
            mouse over the card, Tab to it, or judge it as a finger would.
          </p>
        </header>
        <section
          aria-labelledby="device-heading"
          className="flex flex-col gap-3"
        >
          <h2
            className="text-base font-semibold text-neutral-50"
            id="device-heading"
          >
            What this device says
          </h2>
          <dl className="flex flex-col gap-2" data-capabilities="">
            {describeCapabilities(capabilities).map((line) => (
              <div className={REPORT_ROW_CLASS} key={line.query}>
                <dt className={QUERY_CLASS}>{line.query}</dt>
                <dd className="m-0">
                  <span className={VALUE_PILL_CLASS}>{line.value}</span>
                </dd>
                <dd className="m-0 text-sm text-neutral-300">{line.meaning}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-neutral-100" data-verdict="">
            {verdictOf(capabilities)}
          </p>
        </section>
        <section aria-labelledby="try-heading" className="flex flex-col gap-3">
          <h2
            className="text-base font-semibold text-neutral-50"
            id="try-heading"
          >
            Try the card
          </h2>
          <div
            aria-label="Judge the card as"
            className={CHOICE_ROW_CLASS}
            role="group"
          >
            {CHOICES.map((option) => (
              <button
                aria-pressed={choice === option.choice}
                className={`${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`}
                data-pressed={choice === option.choice ? '' : undefined}
                data-specimen-start={
                  option.choice === 'device' ? '' : undefined
                }
                key={option.choice}
                onClick={() => {
                  setChoice(option.choice)
                }}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className={CARD_GRID_CLASS}>
            <TrailCard
              dispatch={dispatch}
              isDetailShown={reason !== null}
              onOpen={() => {
                setOpenedTrail(`Opened ${OPEN_TRAIL.name}.`)
              }}
              state={state}
              trail={OPEN_TRAIL}
            />
            <TrailCard
              isDetailShown
              isDisabled
              state="disabled"
              trail={CLOSED_TRAIL}
            />
          </div>
          <div className={STATUS_PANEL_CLASS}>
            <p className="text-xs text-neutral-300">
              Card state:{' '}
              <strong
                className="font-semibold text-neutral-50"
                data-card-state-name=""
              >
                {CARD_STATE_NAMES[state]}
              </strong>
              {' · '}
              Judged as:{' '}
              <span data-input-mode="">
                {mode === 'pointer' ? 'a pointer' : 'touch'}
              </span>
            </p>
            <p className="mt-1 text-sm text-neutral-100" data-reveal="">
              Details shown because: {REVEAL_WORDS[reason ?? 'folded']}.
            </p>
            <p className="mt-1 text-sm text-neutral-100" role="status">
              {openedTrail}
            </p>
          </div>
          <p className={RULE_NOTE_CLASS}>
            Rule: hover never carries information alone. What a hover reveals is
            also shown by keyboard focus, and on a device that cannot hover it
            is on the page all the time.
          </p>
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
