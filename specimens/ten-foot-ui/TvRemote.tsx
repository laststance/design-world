import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  EYEBROW_CLASS,
  PAGE_COLUMN_CLASS,
  STATUS_PANEL_CLASS,
} from '../shared/transport-class-names.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { Remote } from './Remote.tsx'
import { StateKey } from './StateKey.tsx'
import { placeOf, tileOf } from './tv-data.ts'
import { OUTCOME_NAMES, startingTvState, tvReducer } from './tv-model.ts'
import { TvScreen } from './TvScreen.tsx'

/**
 * 10-foot UI, driven by a remote: the home screen of a made-up TV app in a 16 by 9 frame that scales with the window down
 * to 960 px, and below that is drawn at 960 px in a window that scrolls sideways and follows the ring. The arrow keys,
 * Enter (OK) and Escape or Backspace (Back) work on the screen once it has the focus, and the same buttons are on the page
 * as a remote. The focus moves to the nearest tile in the direction pressed, wears a large white ring and a lift, and
 * keeps its poster inside the safe margin by scrolling the row; at an edge it stays and says so; a tile that is not out
 * yet can be reached and opens nothing. A line under the screen names the button pressed, the tile focused, and the
 * state, and a live region says what each press did. A key under it names the seven states.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `ten-foot-ui--remote`.
 *
 * @param props - The state the specimen starts in: `open` starts with the focus on a poster deep in a row, `closed` at rest.
 * @returns The fake application with its screen, remote, readout and key.
 *
 * @example
 * ```tsx
 * <TvRemote initialState="closed" />
 * ```
 */
export default function TvRemote({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    tvReducer,
    initialState === 'open',
    startingTvState,
  )
  const focused = tileOf(state.focusedId)
  const buttonClass = `${CONTROL_BASE_CLASS} ${CONTROL_CLASS}`

  return (
    <AppScreen>
      <div
        className={PAGE_COLUMN_CLASS}
        onKeyDown={(event) => {
          // Escape and Backspace are Back wherever the focus is on the page; a held key is one press
          if (
            (event.key === 'Escape' || event.key === 'Backspace') &&
            !event.repeat
          ) {
            dispatch({ type: 'back' })
          }
        }}
      >
        <header>
          <p className={EYEBROW_CLASS}>Ten feet from the screen</p>
          <h1 className="text-2xl font-semibold text-neutral-50">
            10-foot UI with a remote
          </h1>
          <p
            data-specimen-intro
            className="mt-2 max-w-[572px] text-sm text-neutral-300"
          >
            Tab to the screen, then use the arrow keys, Enter for OK and Escape
            for Back. Or press the remote&apos;s buttons below. There is no
            pointer on a TV: the ring is the only sign of where you are.
          </p>
        </header>
        <TvScreen dispatch={dispatch} state={state} />
        <div className="grid gap-4 md:grid-cols-[auto_1fr] md:items-start">
          <section
            aria-labelledby="remote-heading"
            className="flex flex-col gap-3"
          >
            <h2
              className="text-base font-semibold text-neutral-50"
              id="remote-heading"
            >
              Remote
            </h2>
            <Remote dispatch={dispatch} />
            <div className="flex flex-wrap gap-2">
              <button
                aria-pressed={state.isSafeAreaShown}
                className={buttonClass}
                data-pressed={state.isSafeAreaShown ? '' : undefined}
                onClick={() => {
                  dispatch({ type: 'toggle-safe-area' })
                }}
                type="button"
              >
                Safe margin
              </button>
              <button
                className={buttonClass}
                onClick={() => {
                  dispatch({ type: 'reset' })
                }}
                type="button"
              >
                Reset
              </button>
            </div>
          </section>
          <div className={STATUS_PANEL_CLASS}>
            <p className="text-xs text-neutral-300">
              Button:{' '}
              <strong
                className="font-semibold text-neutral-50"
                data-last-key=""
              >
                {state.lastKey ?? 'none yet'}
              </strong>
              {' · '}
              State:{' '}
              <strong className="font-semibold text-neutral-50" data-outcome="">
                {OUTCOME_NAMES[state.outcome]}
              </strong>
            </p>
            <p
              className="mt-1 text-sm text-neutral-100 tabular-nums"
              data-focus=""
            >
              Focus: {focused.title}, {placeOf(focused)}
            </p>
            <p
              className="mt-1 text-sm text-neutral-100"
              data-message=""
              role="status"
            >
              {state.message}
            </p>
            <p className="mt-2 text-xs text-neutral-300">
              On a narrow window the screen is drawn at a size you can read, so
              it is wider than the window: it follows the ring, and a swipe
              moves it. This panel says what the ring is on.
            </p>
          </div>
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
