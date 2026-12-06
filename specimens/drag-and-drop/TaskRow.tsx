import type { KeyboardEvent, PointerEvent, ReactElement } from 'react'

import {
  GRIP_CLASS,
  INSERT_LINE_CLASS,
  ROW_CLASS,
  ROW_TITLE_CLASS,
  SLOT_CLASS,
  STATUS_WORD_CLASS,
} from './class-names.ts'
import { GripDots } from './GripDots.tsx'
import { GRIP_ATTRIBUTE, ITEM_ATTRIBUTE } from './list-dom.ts'
import { titleOf } from './list-model.ts'

/** The id of the sentence that tells how to move a task; each grip names it as its description. */
export const HELP_ID = 'backlog-help'

/** What a row says of itself in a word, by what it is in. */
const STATUS_WORDS = {
  held: 'Picked up',
  dropped: 'Moved',
  rest: null,
} as const

/** What a row is in: in hand, just moved by a drop, or at rest. */
export type RowStatus = keyof typeof STATUS_WORDS

/** What {@link TaskRow} takes. */
interface TaskRowProps {
  /** The task's id. */
  readonly id: string
  /** What the row is in. */
  readonly status: RowStatus
  /** Whether this is the first row: its grip is where the reader's work starts when the stage lets them in. */
  readonly isFirst: boolean
  /** Where the landing line lies: in the gap above the row, in the gap under it, or nowhere. */
  readonly line: 'before' | 'after' | null
  /** Called for a key pressed on the grip. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  /** Called when the focus leaves the grip. */
  readonly onBlur: () => void
  /** Called for a pointer pressed on the grip. */
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void
}

/**
 * One task of the list: its slot, the landing line when the item in hand would land beside it, and the row with its grip,
 * its words and the word of its state. The grip is a button named after the task and says with `aria-pressed` whether the
 * task is in hand; its name does not change with it.
 *
 * The list draws one for each task.
 *
 * @param props - The task, what it is in, where the landing line lies and the grip's handlers.
 * @returns The slot of the task.
 *
 * @example
 * ```tsx
 * <TaskRow id="invoice" isFirst={false} line={null} onBlur={blur} onKeyDown={key} onPointerDown={press} status="rest" />
 * ```
 */
export function TaskRow({
  id,
  status,
  isFirst,
  line,
  onKeyDown,
  onBlur,
  onPointerDown,
}: TaskRowProps): ReactElement {
  const title = titleOf(id)
  const statusWord = STATUS_WORDS[status]
  return (
    <li className={SLOT_CLASS} {...{ [ITEM_ATTRIBUTE]: id }}>
      {/* The line lies in the gap above the row the item in hand would land before */}
      {line === 'before' ? (
        <div aria-hidden="true" className={`${INSERT_LINE_CLASS} -top-1.5`} />
      ) : null}
      <div className={ROW_CLASS} data-item-row="" data-status={status}>
        <button
          aria-describedby={HELP_ID}
          aria-label={`Reorder ${title}`}
          aria-pressed={status === 'held'}
          className={GRIP_CLASS}
          data-specimen-start={isFirst ? '' : undefined}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          type="button"
          {...{ [GRIP_ATTRIBUTE]: id }}
        >
          <GripDots />
        </button>
        <span className={ROW_TITLE_CLASS}>{title}</span>
        {statusWord === null ? null : (
          <span className={STATUS_WORD_CLASS}>{statusWord}</span>
        )}
      </div>
      {/* The line lies in the gap under the last row when the item in hand would land at the end */}
      {line === 'after' ? (
        <div aria-hidden="true" className={`${INSERT_LINE_CLASS} bottom-0.5`} />
      ) : null}
    </li>
  )
}
