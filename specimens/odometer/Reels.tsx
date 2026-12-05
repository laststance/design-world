import type { ReactElement, RefObject } from 'react'

import {
  CELL_CLASS,
  COLUMN_CLASS,
  GAP_CLASS,
  REELS_CLASS,
  SEPARATOR_CLASS,
  STRIP_CLASS,
  WINDOW_CLASS,
} from './class-names.ts'
import { transformAt } from './odometer-model.ts'
import type { ColumnPlan } from './odometer-model.ts'
import { COLUMN_ATTRIBUTE, STRIP_ATTRIBUTE } from './roll-dom.ts'

/** What {@link ColumnView} draws. */
interface ColumnViewProps {
  /** The column's plan: its cells, and where its strip stands at rest. */
  readonly column: ColumnPlan
  /** The cell the strip is held at, which may be a fraction; the column's end cell by default. */
  readonly heldIndex?: number
  /** Extra classes of the column, which a sample uses to show a column that is half in. */
  readonly extraClass?: string
}

/**
 * One column of the number: a window one cell tall, a strip of the digits the reel passes, held at the cell the plan
 * says, and the comma that follows the column when it has one. A blank cell holds a no-break space, so that it keeps its
 * height.
 *
 * The real reels and the samples of the state key both draw it, so that they cannot drift apart.
 *
 * @param props - The column, where its strip is held and the extra classes.
 * @returns The column.
 *
 * @example
 * ```tsx
 * <ColumnView column={planColumns(9, 9, false)[0]} />
 * ```
 */
export function ColumnView({
  column,
  heldIndex = column.endIndex,
  extraClass = '',
}: ColumnViewProps): ReactElement {
  const attributes = { [COLUMN_ATTRIBUTE]: column.place }
  return (
    <span {...attributes} className={`${COLUMN_CLASS} ${extraClass}`}>
      <span className={WINDOW_CLASS}>
        <span
          {...{ [STRIP_ATTRIBUTE]: '' }}
          className={STRIP_CLASS}
          style={{ transform: transformAt(heldIndex) }}
        >
          {column.cells.map((cell, index) => (
            <span
              className={CELL_CLASS}
              key={`${column.key}-${cell}-${String(index)}`}
            >
              {cell === '' ? ' ' : cell}
            </span>
          ))}
        </span>
      </span>
      {column.hasSeparator ? <span className={SEPARATOR_CLASS}>,</span> : null}
      <span className={GAP_CLASS} />
    </span>
  )
}

/** What {@link Reels} draws. */
interface ReelsProps {
  /** The plan of the number, left to right. */
  readonly columns: readonly ColumnPlan[]
  /** The name of the odometer's state, which the colour of the digits follows. */
  readonly phase: string
  /** The ref the roll hook finds the columns through. */
  readonly reelsRef: RefObject<HTMLSpanElement | null>
}

/**
 * The row of reels: every column of the number side by side, hidden from assistive technology because the value is
 * carried once as text beside it.
 *
 * The specimen draws it inside the display card.
 *
 * @param props - The plan, the state's name and the ref.
 * @returns The reels.
 *
 * @example
 * ```tsx
 * <Reels columns={columns} phase="idle" reelsRef={ref} />
 * ```
 */
export function Reels({ columns, phase, reelsRef }: ReelsProps): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={REELS_CLASS}
      data-phase={phase}
      data-reels=""
      ref={reelsRef}
    >
      {columns.map((column) => (
        <ColumnView column={column} key={column.key} />
      ))}
    </span>
  )
}
