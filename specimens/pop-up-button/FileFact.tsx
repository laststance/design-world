import type { ReactElement } from 'react'

import type { FactParts } from './sort-model.ts'

/** What {@link FileFact} draws. */
interface FileFactProps {
  /** The figure and the unit of the fact. */
  readonly parts: FactParts
  /** The classes of the cell: its face, its fixed width and its colour. */
  readonly cellClass: string
  /** The classes of the figure's box, which is right aligned so that the last digits of every row stand in one column. */
  readonly figureClass: string
}

/**
 * One fact of a file row, a size or an age, in a cell of one fixed width: the figure in a right-aligned box of its own,
 * then a no-break space and the unit. The cell reads as `5.2 MB` or `3 days ago` to a screen reader, as it did when it
 * was one string, while the digits of every row stand under one another whatever the unit's length.
 *
 * {@link SortMenu} draws it twice in each row of the list, and {@link SortStates} once in each row of a sample.
 *
 * @param props - The parts of the fact and the classes of its cell and its figure.
 * @returns The cell.
 *
 * @example
 * ```tsx
 * <FileFact cellClass={FILE_AGE_CELL_CLASS} figureClass={FILE_AGE_FIGURE_CLASS} parts={editedPartsOf(3)} />
 * ```
 */
export function FileFact({
  parts,
  cellClass,
  figureClass,
}: FileFactProps): ReactElement {
  return (
    <span className={cellClass}>
      <span className={figureClass}>{parts.figure}</span>
      {' '}
      {parts.unit}
    </span>
  )
}
