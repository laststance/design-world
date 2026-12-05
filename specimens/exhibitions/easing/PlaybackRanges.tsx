import type { ReactElement } from 'react'

import { RangeField } from './RangeField.tsx'

/** The shortest and the longest duration the reader can set, in milliseconds, and the step between them. */
const FASTEST_MS = 300
const SLOWEST_MS = 2400
const STEP_MS = 100

/** What the two ranges are given. */
interface PlaybackRangesProps {
  /** How long a playback lasts, in milliseconds. */
  readonly durationMs: number
  readonly onDurationChange: (durationMs: number) => void
  /** How much of the duration has passed, from 0 to 1. */
  readonly time: number
  /** Sets the time by hand, from 0 to 1. */
  readonly onTimeChange: (time: number) => void
}

/**
 * The two ranges of the easing pieces: Duration, which sets how long a playback lasts, and Time, which is the clock the
 * dots stand at and which the reader drags to move every dot by hand, whether or not anything plays.
 *
 * "Twelve curves" and "Compare two" both render it above their curves.
 *
 * @param props - The duration, the time and what to do when either changes.
 * @returns The two ranges side by side, one above the other on a narrow screen.
 *
 * @example
 * ```tsx
 * <PlaybackRanges durationMs={1200} onDurationChange={setDuration} onTimeChange={clock.scrubTo} time={0.5} />
 * ```
 */
export function PlaybackRanges({
  durationMs,
  onDurationChange,
  time,
  onTimeChange,
}: PlaybackRangesProps): ReactElement {
  const percent = Math.round(time * 100)
  return (
    <div className="grid gap-x-8 gap-y-2 md:grid-cols-2">
      <RangeField
        label="Duration"
        max={SLOWEST_MS}
        min={FASTEST_MS}
        onChange={onDurationChange}
        step={STEP_MS}
        value={durationMs}
        valueWords={`${durationMs} ms`}
      />
      <RangeField
        label="Time"
        max={100}
        min={0}
        onChange={(value) => {
          onTimeChange(value / 100)
        }}
        spokenValue={`${percent} percent of the duration`}
        step={1}
        value={percent}
        valueWords={`${percent}%`}
      />
    </div>
  )
}
