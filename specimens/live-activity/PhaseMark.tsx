import type { ReactElement } from 'react'

import { Glyph } from './Glyph.tsx'
import type { MacroPhase } from './macro-model.ts'

/** What {@link PhaseMark} draws. */
interface PhaseMarkProps {
  /** The phase to mark. */
  readonly phase: MacroPhase
}

/**
 * Draws the small mark of a phase: a ring that turns while the macro plays, a pause while it waits, a red square once it
 * is stopped and a grey dot while it is idle. It is a picture beside words, hidden from assistive technology; the ring
 * turns only when motion is allowed.
 *
 * The notch island, the icon ring and the leading chip draw it.
 *
 * @param props - The phase.
 * @returns The mark.
 *
 * @example
 * ```tsx
 * <PhaseMark phase="playing" />
 * ```
 */
export function PhaseMark({ phase }: PhaseMarkProps): ReactElement {
  // A ring that turns while the macro plays
  if (phase === 'playing') {
    return (
      <span
        aria-hidden="true"
        className="size-4 shrink-0 rounded-full border-2 border-orange-400 border-t-transparent motion-safe:animate-spin"
      />
    )
  }
  // A pause mark while it waits
  if (phase === 'waiting') {
    return (
      <span aria-hidden="true" className="text-amber-300">
        <Glyph name="pause" />
      </span>
    )
  }
  // A red square once it is stopped
  if (phase === 'stopped') {
    return (
      <span aria-hidden="true" className="text-red-400">
        <Glyph name="stop" />
      </span>
    )
  }
  return (
    <span aria-hidden="true" className="text-neutral-400">
      <Glyph name="dot" />
    </span>
  )
}
