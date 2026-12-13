import { useState } from 'react'
import type { ReactElement } from 'react'

import { CONTROL_ROW, PILL, SENTENCE } from '../shared/class-names.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import { CurvePlot } from './CurvePlot.tsx'
import { cssOf, EASING_CURVES } from './easing-curves.ts'
import type { EasingCurve } from './easing-curves.ts'
import { PlaybackRanges } from './PlaybackRanges.tsx'
import { Track } from './Track.tsx'
import { useEasingClock } from './use-easing-clock.ts'

/** The duration the piece starts with, in milliseconds. */
const FIRST_DURATION_MS = 1200

/** Where a card's playback is: not played, running, or finished. */
type CardState = 'idle' | 'playing' | 'done'

/**
 * Says where a card's playback is.
 *
 * @param isActive - Whether the clock is running for this card.
 * @param isPlaying - Whether the clock is running.
 * @param time - How much of the duration has passed.
 * @returns `playing` while it runs for the card, `done` once it has run its course, else `idle`.
 */
function stateOf(
  isActive: boolean,
  isPlaying: boolean,
  time: number,
): CardState {
  // A card the clock does not run for stays where it was
  if (!isActive) {
    return 'idle'
  }
  // While the clock runs for the card, the card is playing
  if (isPlaying) {
    return 'playing'
  }
  return time >= 1 ? 'done' : 'idle'
}

/**
 * Says where the piece is, for the live region: what is playing, or what can be done.
 *
 * @param isReduced - Whether the reader asked for less motion.
 * @param isPlaying - Whether the clock is running.
 * @param active - The names the playback is for, or `null` for all twelve.
 * @returns The sentence.
 */
function statusOf(
  isReduced: boolean,
  isPlaying: boolean,
  active: readonly string[] | null,
): string {
  // Where motion is off, the sentence says that nothing plays
  if (isReduced) {
    return 'Motion is off on this device, so nothing plays. Drag Time to move every dot yourself: the dots under each track mark where the movement is slow and where it is fast.'
  }
  // While the clock runs, the sentence says what plays
  if (isPlaying) {
    return `Playing ${active === null ? 'all twelve curves' : active.join(', ')}.`
  }
  return 'Ready. Play one curve, play all, or drag Time.'
}

/** Every sentence the line can say while the Play buttons are offered: at rest, playing all, and playing each curve. */
const PLAYING_SENTENCES = [
  statusOf(false, false, null),
  statusOf(false, true, null),
  ...EASING_CURVES.map((curve) => statusOf(false, true, [curve.name])),
]

/** What a card of the grid is given. */
interface CurveCardProps {
  readonly curve: EasingCurve
  /** The time the card's dot stands at. */
  readonly time: number
  readonly state: CardState
  /** The way to play this curve alone; `null` for a reader who asked for less motion. */
  readonly onPlay: (() => void) | null
}

/**
 * One curve of the grid: its name and where the name comes from, the curve drawn with its handles, the track with the
 * trail and the dot, the CSS that writes it, a sentence on how it feels, and a button that plays it.
 *
 * @param props - The curve, the time of its dot and the way to play it.
 * @returns The card.
 */
function CurveCard({
  curve,
  time,
  state,
  onPlay,
}: CurveCardProps): ReactElement {
  return (
    <li
      className="flex flex-col gap-2 rounded-[14px] border border-[var(--line)] bg-[var(--s1)] p-4"
      data-curve={curve.name}
      data-state={state}
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[18px] font-medium leading-snug text-[var(--fg)]">
          {curve.name}
        </p>
        <span className="text-[13px] text-[var(--fg-3)]">{curve.source}</span>
      </div>
      <CurvePlot traces={[{ curve, time, style: 'solid' }]} />
      <Track curve={curve} dot="filled" time={time} />
      <p className="font-mono text-[14px] leading-5 text-[var(--fg-2)] [overflow-wrap:anywhere]">
        {cssOf(curve)}
      </p>
      <p className={SENTENCE}>{curve.feel}</p>
      {onPlay !== null && (
        // The button stands at the card's foot, so that equal cards of a row hold it at one height whatever their words take
        <div className="mt-auto">
          <button
            aria-label={`Play ${curve.name}`}
            className={PILL}
            onClick={onPlay}
            type="button"
          >
            Play
          </button>
        </div>
      )}
    </li>
  )
}

/**
 * "Twelve curves you can feel": twelve easing curves, each drawn as its graph with the handles of its cubic Bezier,
 * and played on a dot on a track. The five CSS keywords come from MDN's `<easing-function>` page, the other seven from
 * easings.net, with the numbers each gives. A range sets how long a playback lasts, and a second range is the clock
 * itself: dragging it moves every dot, so that the curves can be compared by hand, at any moment of the time.
 *
 * Operable by mouse, keyboard and touch: every curve has its own Play button, "Play all" runs the twelve together, and
 * both ranges are native inputs that take the arrow keys, Home and End. For a reader who asked for less motion nothing
 * plays: the Play buttons give way to a sentence that says so, the trail under each track still marks where the
 * movement is slow and fast, and the Time range still moves the dots, by the reader's own hand.
 *
 * Rendered by `pages/exhibitions/_PieceWithHost.astro` through the piece host, for the piece
 * `easing-twelve-curves--curves`.
 *
 * @returns The piece.
 *
 * @example
 * ```tsx
 * <Curves />
 * ```
 */
export default function Curves(): ReactElement {
  const [durationMs, setDurationMs] = useState(FIRST_DURATION_MS)
  const clock = useEasingClock(durationMs)
  const isReduced = useReducedMotion()
  const names = EASING_CURVES.map((curve) => curve.name)
  const playing = clock.active ?? names
  return (
    <div data-piece="curves">
      <PlaybackRanges
        durationMs={durationMs}
        onDurationChange={setDurationMs}
        onTimeChange={clock.scrubTo}
        time={clock.time}
      />
      <div className={`${CONTROL_ROW} mt-2`}>
        {!isReduced && (
          <button
            className={PILL}
            onClick={() => {
              clock.play(null)
            }}
            type="button"
          >
            Play all
          </button>
        )}
        <div className="grid">
          {/* An invisible copy of each sentence the line says while the Play buttons are offered, each a paragraph as the line is: the cell keeps the room of the longest at every width, so that a press on Play all or on a curve's Play moves no button under the finger (#958) */}
          {(isReduced ? [] : PLAYING_SENTENCES).map((sentence) => (
            <p
              aria-hidden="true"
              className={`${SENTENCE} invisible col-start-1 row-start-1 before:content-[attr(data-sentence)]`}
              data-sentence={sentence}
              key={sentence}
            />
          ))}
          <p className={`${SENTENCE} col-start-1 row-start-1`} role="status">
            {statusOf(isReduced, clock.isPlaying, clock.active)}
          </p>
        </div>
      </div>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {EASING_CURVES.map((curve) => {
          const isActive = playing.includes(curve.name)
          return (
            <CurveCard
              curve={curve}
              key={curve.name}
              onPlay={
                isReduced
                  ? null
                  : (): void => {
                      clock.play([curve.name])
                    }
              }
              state={stateOf(isActive, clock.isPlaying, clock.time)}
              time={isActive ? clock.time : 0}
            />
          )
        })}
      </ul>
    </div>
  )
}
