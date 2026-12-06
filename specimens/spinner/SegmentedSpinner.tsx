import type { ReactElement } from 'react'

/** What {@link SegmentedSpinner} draws. */
interface SegmentedSpinnerProps {
  /** The classes of the `<svg>`: its size and whether it turns. */
  readonly className: string
}

/**
 * The eight strokes of the spinner, each with the strength it is drawn at: the head of the tail is the strongest, so
 * a turning drawing reads as a sweep and a still one still shows which way it would go.
 */
const STROKES = [
  { angle: 0, strength: 1 },
  { angle: 45, strength: 0.85 },
  { angle: 90, strength: 0.7 },
  { angle: 135, strength: 0.55 },
  { angle: 180, strength: 0.42 },
  { angle: 225, strength: 0.3 },
  { angle: 270, strength: 0.2 },
  { angle: 315, strength: 0.12 },
] as const

/**
 * A spinner made of eight strokes round a centre, the kind that turns beside a sentence. It is a picture: hidden from
 * assistive technology, because the sentence beside it says what is going on. The caller's classes decide whether it
 * turns, so that a reader who asked for less motion sees it still.
 *
 * The sending-line specimen draws it in the line under its button and in the samples of its key.
 *
 * @param props - The classes of the drawing.
 * @returns The spinner.
 *
 * @example
 * ```tsx
 * <SegmentedSpinner className="size-4 motion-safe:animate-spin" />
 * ```
 */
export function SegmentedSpinner({
  className,
}: SegmentedSpinnerProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2.4"
      viewBox="0 0 24 24"
    >
      {STROKES.map((stroke) => (
        <path
          d="M12 2.5v5"
          key={stroke.angle}
          opacity={stroke.strength}
          transform={`rotate(${String(stroke.angle)} 12 12)`}
        />
      ))}
    </svg>
  )
}
