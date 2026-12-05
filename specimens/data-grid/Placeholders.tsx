import type { ReactElement } from 'react'

import { EMPTY_BODY_CLASS, SKELETON_BAR_CLASS } from './class-names.ts'
import { ROW_HEIGHT_PX } from './columns.ts'

/** What {@link SkeletonRows} draws. */
interface SkeletonRowsProps {
  /** How many rows of placeholders to draw. */
  readonly count: number
  /** The width of each row in CSS pixels, or `null` to fill the box they are in. */
  readonly widthPx: number | null
}

/** What {@link EmptyBody} says. */
interface EmptyBodyProps {
  /** The words of the filter that matched nothing; an empty text says the grid holds no record at all. */
  readonly filter: string
}

/** The widths of the three bars of a placeholder row, so that the rows do not look cut from one die. */
const BAR_WIDTHS = ['w-28', 'w-14', 'w-20'] as const

/**
 * Rows of grey bars that stand where the records will come: the grid's loading state. They are a picture, and the grid
 * says in words, in `aria-busy` and in its live region, that its records are on their way.
 *
 * The grid draws them while it loads, and the key under it draws two of them as the sample of that state.
 *
 * @param props - How many rows and how wide.
 * @returns The rows.
 *
 * @example
 * ```tsx
 * <SkeletonRows count={8} widthPx={1258} />
 * ```
 */
export function SkeletonRows({
  count,
  widthPx,
}: SkeletonRowsProps): ReactElement {
  return (
    <div
      aria-hidden="true"
      data-skeleton=""
      style={widthPx === null ? undefined : { width: widthPx }}
    >
      {Array.from({ length: count }, (_unused, index) => (
        <div
          className="flex items-center gap-4 border-b border-white/10 px-3"
          key={index}
          style={{ height: ROW_HEIGHT_PX }}
        >
          {BAR_WIDTHS.map((width) => (
            <span className={`${SKELETON_BAR_CLASS} ${width}`} key={width} />
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * The sentence that stands where the rows would be when the filter matches no record: what happened, and what to do.
 *
 * The grid draws it, as a row of its own, when nothing is shown, and the key under it draws it as the sample of that state.
 *
 * @param props - The words of the filter.
 * @returns The sentence.
 *
 * @example
 * ```tsx
 * <EmptyBody filter="zzz" />
 * ```
 */
export function EmptyBody({ filter }: EmptyBodyProps): ReactElement {
  return (
    <p className={EMPTY_BODY_CLASS} data-empty="">
      {filter.trim() === ''
        ? 'The grid holds no record.'
        : `No record matches “${filter.trim()}”. Clear the filter to see every record again.`}
    </p>
  )
}
