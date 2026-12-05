import { useId, useState } from 'react'
import type { ReactElement } from 'react'

import { CONTROL_ROW, FIELD_LABEL, RANGE } from '../shared/class-names.ts'

import {
  OptimisticCard,
  ProgressBarCard,
  RevealCard,
  SkeletonCard,
  SpinnerCard,
} from './WaitCards.tsx'

/** The shortest and the longest wait the reader can set, in seconds. */
const FEWEST_SECONDS = 1
const MOST_SECONDS = 8

/** The wait length the piece starts with, in seconds. */
const FIRST_SECONDS = 3

/**
 * "Five ways to wait": five kinds of waiting state side by side, each started by its own button, each with a line on
 * when it fits. One range sets how long every wait lasts, so that the same wait can be seen as a ring, a bar,
 * placeholders, a list that settles and a page that fills in part by part. The waits are timers; nothing leaves the page.
 *
 * Operable by mouse, keyboard and touch: each card has its own button, the range takes the arrow keys, and every
 * control is a native element with a 44px target on a touch screen. A reader who asked for less motion sees the ring
 * and the placeholders stand still: the states still change and are still written out.
 *
 * Rendered by `pages/exhibitions/_PieceWithHost.astro` through the piece host, for the piece
 * `five-ways-to-wait--five`.
 *
 * @returns The piece.
 *
 * @example
 * ```tsx
 * <Five />
 * ```
 */
export default function Five(): ReactElement {
  const [seconds, setSeconds] = useState(FIRST_SECONDS)
  const rangeId = useId()
  const durationMs = seconds * 1000
  return (
    <div data-piece="five">
      <div className={CONTROL_ROW}>
        <label className={FIELD_LABEL} htmlFor={rangeId}>
          Wait length
        </label>
        <output
          className="text-[16px] tabular-nums text-[var(--fg)]"
          htmlFor={rangeId}
        >
          {seconds} {seconds === 1 ? 'second' : 'seconds'}
        </output>
      </div>
      <input
        className={RANGE}
        id={rangeId}
        max={MOST_SECONDS}
        min={FEWEST_SECONDS}
        onChange={(event) => {
          setSeconds(Number(event.currentTarget.value))
        }}
        step={1}
        type="range"
        value={seconds}
      />
      <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <SpinnerCard durationMs={durationMs} />
        <ProgressBarCard durationMs={durationMs} />
        <SkeletonCard durationMs={durationMs} />
        <OptimisticCard durationMs={durationMs} />
        <RevealCard durationMs={durationMs} />
      </ul>
    </div>
  )
}
