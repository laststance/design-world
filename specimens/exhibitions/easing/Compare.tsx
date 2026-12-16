import { useId, useState } from 'react'
import type { ReactElement } from 'react'

import { countWords } from '../../../lib/count-words.ts'
import {
  CONTROL_ROW,
  FIELD_LABEL,
  PILL,
  SELECT,
  SENTENCE,
} from '../shared/class-names.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import { CurvePlot } from './CurvePlot.tsx'
import {
  cssOf,
  curveNamed,
  EASING_CURVES,
  progressAt,
} from './easing-curves.ts'
import { PlaybackRanges } from './PlaybackRanges.tsx'
import { Track } from './Track.tsx'
import { useEasingClock } from './use-easing-clock.ts'

/** The two curves the piece starts with: constant speed against the curve this site's own motion runs on. */
const FIRST_A = 'linear'
const FIRST_B = 'easeOutExpo'

/** The duration the piece starts with, in milliseconds. */
const FIRST_DURATION_MS = 1200

/** What one of the two selects is given. */
interface CurveSelectProps {
  readonly label: string
  readonly value: string
  readonly onChange: (name: string) => void
}

/**
 * A select of the twelve curves, with its own label above it.
 *
 * @param props - The label, the curve chosen and what to do on a change.
 * @returns The select.
 */
function CurveSelect({
  label,
  value,
  onChange,
}: CurveSelectProps): ReactElement {
  const id = useId()
  return (
    <div>
      <label className={FIELD_LABEL} htmlFor={id}>
        {label}
      </label>
      <select
        className={SELECT}
        id={id}
        onChange={(event) => {
          onChange(event.currentTarget.value)
        }}
        value={value}
      >
        {EASING_CURVES.map((curve) => (
          <option key={curve.name} value={curve.name}>
            {curve.name}
          </option>
        ))}
      </select>
    </div>
  )
}

/**
 * Writes where the two movements stand against each other, as a sentence.
 *
 * @param nameA - The first curve's name.
 * @param nameB - The second curve's name.
 * @param progressA - How far the first has got, from 0 to 1.
 * @param progressB - How far the second has got, from 0 to 1.
 * @returns The two shares in percent, and which is ahead and by how much.
 *
 * @example
 * ```ts
 * standingOf('linear', 'ease-out', 0.5, 0.68) // => 'linear has covered 50% and ease-out 68%: ease-out is 18 points ahead.'
 * ```
 */
function standingOf(
  nameA: string,
  nameB: string,
  progressA: number,
  progressB: number,
): string {
  const percentA = Math.round(progressA * 100)
  const percentB = Math.round(progressB * 100)
  const gap = Math.abs(percentB - percentA)
  const covered = `${nameA} has covered ${percentA}% and ${nameB} ${percentB}%`
  // Level is said as a tie, not as a gap of zero points
  if (gap === 0) {
    return `${covered}: they are level.`
  }
  const ahead = percentB > percentA ? nameB : nameA
  return `${covered}: ${ahead} is ${countWords(gap, 'point', 'points')} ahead.`
}

/**
 * "Compare two": the reader picks two of the twelve curves, and both are drawn on one graph and run on two tracks at the
 * same time. A solid line and a filled dot are the first curve, a dashed line and a ring the second. The Time range moves
 * both dots by hand, and the sentence under them says how far each has got at that moment and which is ahead.
 *
 * Operable by mouse, keyboard and touch: two native selects, a Duration range, a Time range and a "Play both" button, each
 * 44px high on a touch screen. For a reader who asked for less motion nothing plays: "Play both" gives way to a
 * sentence that says so, and the Time range still moves both dots, by the reader's own hand.
 *
 * Rendered by `pages/exhibitions/_PieceWithHost.astro` through the piece host, for the piece
 * `easing-twelve-curves--compare`.
 *
 * @returns The piece.
 *
 * @example
 * ```tsx
 * <Compare />
 * ```
 */
export default function Compare(): ReactElement {
  const [nameA, setNameA] = useState(FIRST_A)
  const [nameB, setNameB] = useState(FIRST_B)
  const [durationMs, setDurationMs] = useState(FIRST_DURATION_MS)
  const clock = useEasingClock(durationMs)
  const isReduced = useReducedMotion()
  const curveA = curveNamed(nameA)
  const curveB = curveNamed(nameB)
  const percent = Math.round(clock.time * 100)
  return (
    <div data-piece="compare">
      <div className="grid gap-4 md:grid-cols-2">
        <CurveSelect label="First curve" onChange={setNameA} value={nameA} />
        <CurveSelect label="Second curve" onChange={setNameB} value={nameB} />
      </div>
      <div className="mt-4">
        <PlaybackRanges
          durationMs={durationMs}
          onDurationChange={setDurationMs}
          onTimeChange={clock.scrubTo}
          time={clock.time}
        />
      </div>
      <div className={`${CONTROL_ROW} mt-2`}>
        {isReduced ? (
          <p className={SENTENCE} role="status">
            Motion is off on this device, so nothing plays. Drag Time to move
            both dots yourself.
          </p>
        ) : (
          <button
            className={PILL}
            onClick={() => {
              clock.play(null)
            }}
            type="button"
          >
            Play both
          </button>
        )}
      </div>

      <div className="mt-4 grid items-center gap-6 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <CurvePlot
          traces={[
            { curve: curveA, time: clock.time, style: 'solid' },
            { curve: curveB, time: clock.time, style: 'dashed' },
          ]}
        />
        <div className="flex flex-col gap-2">
          <p className={SENTENCE}>
            <span className="font-medium text-[var(--fg)]">
              First, {curveA.name}
            </span>{' '}
            (solid line, filled dot):{' '}
            <span className="font-mono text-[16px]">{cssOf(curveA)}</span>
          </p>
          <Track curve={curveA} dot="filled" time={clock.time} />
          <p className={SENTENCE}>
            <span className="font-medium text-[var(--fg)]">
              Second, {curveB.name}
            </span>{' '}
            (dashed line, ring):{' '}
            <span className="font-mono text-[16px]">{cssOf(curveB)}</span>
          </p>
          <Track curve={curveB} dot="ring" time={clock.time} />
          <p
            className="mt-2 max-w-[var(--measure)] text-[18px] leading-snug text-[var(--fg)]"
            data-standing=""
          >
            At {percent}% of the time,{' '}
            {standingOf(
              curveA.name,
              curveB.name,
              progressAt(curveA, clock.time),
              progressAt(curveB, clock.time),
            )}
          </p>
        </div>
      </div>
    </div>
  )
}
