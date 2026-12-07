import { useEffect, useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ScreenIcon } from '../shared/screen-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'

import {
  ORB_CLASS,
  ROUND_BUTTON_CLASS,
  SOURCE_LIST_CLASS,
  SOURCE_ROW_CLASS,
  UTILITY_WINDOW_CLASS,
} from './hero-list-class-names.ts'
import {
  buttonWordsOf,
  DESTINATIONS,
  destinationOf,
  heroReducer,
  initialHeroState,
} from './hero-list-model.ts'
import { HERO_LIST_STATES } from './hero-list-states.tsx'

/** The time between two ticks of a fake run, in milliseconds. */
const TICK_MS = 160

/** The length of the progress ring's circle, for a radius of 46 in a box of 100. */
const RING_LENGTH = 289

/**
 * Sidebar layout, Source list with one hero action: a made-up tidy-up utility's first screen. A source list of seven
 * destinations stands at the left (a row of icons that scrolls by itself on a phone), and the content area holds one
 * illustration, one greeting, one line and one large round button that overhangs the window's lower edge. Choosing a
 * destination changes the greeting and the button's verb; pressing the button runs a short fake scan with a ring that
 * fills round it, then says what was found. Nothing is scanned or removed.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `sidebar-layout--source-list-hero-action`. The state a specimen starts in makes no difference to it, so it takes no props.
 *
 * @returns The screen and, under it, the key of states.
 *
 * @example
 * ```tsx
 * <HeroSourceList />
 * ```
 */
export default function HeroSourceList(): ReactElement {
  const [state, dispatch] = useReducer(heroReducer, undefined, initialHeroState)
  const destination = destinationOf(state.currentId)
  const isScanning = state.phase === 'scanning'
  // While a run goes on the clock moves it a step at a time, and the run's end or a stop takes the clock away
  useEffect(() => {
    // Only a running scan has a clock
    if (!isScanning) {
      return undefined
    }
    const clock = window.setInterval(() => {
      dispatch({ type: 'tick' })
    }, TICK_MS)
    return (): void => {
      window.clearInterval(clock)
    }
  }, [isScanning])
  const sentence =
    state.phase === 'done'
      ? destination.result
      : isScanning
        ? `Scanning, ${String(state.percent)} per cent.`
        : destination.line
  return (
    <>
      <AppScreen hasRail={false}>
        <div className="flex min-h-0 flex-1 p-3 pb-16 md:p-5 md:pb-16">
          <div className={UTILITY_WINDOW_CLASS}>
            <nav aria-label="Tools" className={SOURCE_LIST_CLASS}>
              <span aria-hidden="true" className="hidden gap-1.5 pb-3 md:flex">
                <span className="size-3 rounded-full bg-white/35" />
                <span className="size-3 rounded-full bg-white/35" />
                <span className="size-3 rounded-full bg-white/35" />
              </span>
              {/* The row scrolls on a phone, and Firefox makes a scrolling box a Tab stop of its own that no reader needs: each button takes the focus and the row scrolls to it */}
              <ul
                className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible max-md:pr-8 max-md:[mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)]"
                tabIndex={-1}
              >
                {DESTINATIONS.map((item) => (
                  <li key={item.id}>
                    <button
                      aria-current={
                        state.currentId === item.id ? 'page' : undefined
                      }
                      className={SOURCE_ROW_CLASS}
                      onClick={() => {
                        dispatch({ type: 'choose', id: item.id })
                      }}
                      type="button"
                    >
                      <ScreenIcon
                        className="size-5 shrink-0"
                        name={item.icon}
                      />
                      <span className="sr-only md:not-sr-only">
                        {item.label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
            <section
              aria-labelledby="hero-heading"
              className="flex min-w-0 flex-1 flex-col items-center justify-center gap-2 px-6 pb-14 text-center"
            >
              <div aria-hidden="true" className={ORB_CLASS}>
                {isScanning ? (
                  <span className="absolute -inset-3 rounded-full border-2 border-transparent border-t-white/80 motion-safe:animate-spin" />
                ) : null}
              </div>
              <h1
                className="mt-4 text-2xl font-medium md:text-3xl"
                id="hero-heading"
              >
                {state.phase === 'done' ? 'All done' : destination.heading}
              </h1>
              <p className="text-sm text-white/85 tabular-nums" role="status">
                {sentence}
              </p>
            </section>
            <button
              className={ROUND_BUTTON_CLASS}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: 'press' })
              }}
              type="button"
            >
              <svg
                aria-hidden="true"
                className="absolute -inset-1.5 size-27 -rotate-90"
                fill="none"
                viewBox="0 0 100 100"
              >
                {isScanning ? (
                  <circle
                    cx="50"
                    cy="50"
                    r="46"
                    stroke="#5eead4"
                    strokeDasharray={RING_LENGTH}
                    strokeDashoffset={RING_LENGTH * (1 - state.percent / 100)}
                    strokeLinecap="round"
                    strokeWidth="4"
                  />
                ) : null}
              </svg>
              <span>{buttonWordsOf(state)}</span>
            </button>
          </div>
        </div>
      </AppScreen>
      <div className="bg-neutral-950 px-4 py-5 text-neutral-100">
        <StateKeyList
          intro="Every look of the utility's first screen, held still and named. The live screen above is the real thing: choose a destination, then press the round button."
          states={HERO_LIST_STATES}
        />
      </div>
    </>
  )
}
