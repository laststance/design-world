import type { ReactElement } from 'react'

import { FadeStack } from './FadeStack.tsx'
import type { FadeLayer } from './FadeStack.tsx'
import { Glyph } from './Glyph.tsx'
import type { MacroPhase } from './macro-model.ts'

/** What {@link PhaseMark} draws. */
interface PhaseMarkProps {
  /** The phase to mark. */
  readonly phase: MacroPhase
}

/**
 * The drawing of each phase, laid on each other: a ring that turns while the macro plays (only when motion is allowed),
 * a pause while it waits, a red square once it is stopped and a grey dot while it is idle. The id of a layer is its
 * phase.
 */
const PHASE_LAYERS: readonly FadeLayer[] = [
  {
    id: 'playing',
    node: (
      <span className="size-4 shrink-0 rounded-full border-2 border-orange-400 border-t-transparent motion-safe:animate-spin" />
    ),
  },
  {
    id: 'waiting',
    node: (
      <span className="text-amber-300">
        <Glyph name="pause" />
      </span>
    ),
  },
  {
    id: 'stopped',
    node: (
      <span className="text-red-400">
        <Glyph name="stop" />
      </span>
    ),
  },
  {
    id: 'idle',
    node: (
      <span className="text-neutral-400">
        <Glyph name="dot" />
      </span>
    ),
  },
]

/**
 * Draws the small mark of a phase: a ring that turns while the macro plays, a pause while it waits, a red square once it
 * is stopped and a grey dot while it is idle. It is a picture beside words, hidden from assistive technology. A change
 * of phase cross-fades the old mark into the new one (all four stay in the page, and only the phase's own shows), and
 * the ring turns only when motion is allowed.
 *
 * The notch island and the leading chip draw it.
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
  return (
    <FadeStack
      active={[phase]}
      className="size-5 shrink-0"
      layers={PHASE_LAYERS}
    />
  )
}
