import type { ReactElement } from 'react'

import { CELL_CLASS, CELLS_CLASS } from './class-names.ts'
import type { ScrambleCell } from './scramble-model.ts'

/** What {@link ScrambleCells} draws. */
interface ScrambleCellsProps {
  /** The frame to draw: one cell for each character of the line. */
  readonly cells: readonly ScrambleCell[]
}

/**
 * The letters of the line on one step of the churn, each in a box one character wide: a settled letter bright and a
 * churning one dim. It is purely visual: the line hides it from assistive technology and gives them the real text as a
 * hidden string, so that a screen reader never hears a glyph that is only churn.
 *
 * The live line and the pinned samples of the state key both draw it, so that they cannot drift apart.
 *
 * @param props - The frame's cells.
 * @returns The row of letters.
 *
 * @example
 * ```tsx
 * <ScrambleCells cells={frameOf('Hi', 0, 1)} />
 * ```
 */
export function ScrambleCells({ cells }: ScrambleCellsProps): ReactElement {
  return (
    <span aria-hidden="true" className={CELLS_CLASS} data-scramble-cells="">
      {cells.map((cell) => (
        <span
          className={CELL_CLASS}
          data-settled={String(cell.isSettled)}
          key={cell.position}
        >
          {cell.char}
        </span>
      ))}
    </span>
  )
}
