import type { ReactElement } from 'react'

import { SAVE_PHASES } from './autosave-model.ts'
import type { SavePhase } from './autosave-model.ts'
import { DOT_CLASS, DOT_LAYER_CLASS, DOT_SHAPE_CLASS } from './class-names.ts'

/** What {@link StatusDot} draws. */
interface StatusDotProps {
  /** The state of the note, whose shape stands whole while the others stand faint. */
  readonly phase: SavePhase
}

/**
 * The dot in front of the status line: the four shapes (a disc, a hollow square, a ring, a diamond) stacked in one 12 px
 * box. The state's own shape is whole and the others are faint, small and blurred, so a change of state is a cross-fade of
 * two shapes and never a cut from one to the other. It is a picture, hidden from assistive technology, because the
 * sentence beside it says the state in words.
 *
 * The note's status line draws it, and a change of `phase` is what moves it.
 *
 * @param props - The note's state.
 * @returns The stack of shapes.
 *
 * @example
 * ```tsx
 * <StatusDot phase="saving" />
 * ```
 */
export function StatusDot({ phase }: StatusDotProps): ReactElement {
  return (
    <span aria-hidden="true" className={DOT_CLASS}>
      {SAVE_PHASES.map((shape) => (
        <span
          className={`${DOT_LAYER_CLASS} ${DOT_SHAPE_CLASS[shape]}`}
          data-active={shape === phase ? 'true' : 'false'}
          data-shape={shape}
          key={shape}
        />
      ))}
    </span>
  )
}
