import type { ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BOX_CLASS,
  HEAD_WORDS_CLASS,
  STATUS_PILL_CLASS,
  STATUS_PILL_SHAPE_CLASS,
} from './tabbed-table-class-names.ts'

/** A pinned row of the table with its look held on by plain classes, and a pinned box in its first cell. */
function RowSample({
  look,
  isChecked = false,
  isFocused = false,
}: {
  readonly look: string
  readonly isChecked?: boolean
  readonly isFocused?: boolean
}): ReactElement {
  return (
    <div
      className={`flex items-center gap-3 rounded-lg border border-white/10 px-2 py-1 text-sm text-neutral-100 ${look}`}
    >
      <span className="grid size-9 place-items-center text-neutral-400">
        <ScreenIcon className="size-5" name="grip" />
      </span>
      <span
        className={`${BOX_CLASS} ${isChecked ? 'border-white bg-white' : ''} ${isFocused ? 'outline-2 outline-offset-2 outline-white' : ''}`}
      >
        {isChecked ? <ScreenIcon className="size-3.5" name="check" /> : null}
      </span>
      <span className="flex-1 font-medium">Cover sheet</span>
    </div>
  )
}

/**
 * The table's header row held still with its box showing the dash: the grip column empty, as the header's own is, the
 * box filled white with a dash, and the header's label TASK set as the live header sets it (#1090: the picture was a
 * body row's box under a row's label, "Cover sheet").
 *
 * @returns The pinned header row.
 */
function HeaderSample(): ReactElement {
  return (
    <div className="flex items-center gap-3 border-b border-white/10 px-2 py-2">
      <span className="size-9" />
      <span className={`${BOX_CLASS} border-white bg-white`}>
        <ScreenIcon className="size-3.5" name="minus" />
      </span>
      <span className={`flex-1 ${HEAD_WORDS_CLASS}`}>Task</span>
    </div>
  )
}

/** The states the key names, each held still by plain classes. */
export const TABBED_TABLE_STATES: readonly NamedState[] = [
  {
    id: 'row-hover',
    name: 'Row under the pointer',
    description:
      'A faint lighter band across the row; a touch screen shows none of it.',
    sample: <RowSample look="bg-white/[0.04]" />,
  },
  {
    id: 'row-selected',
    name: 'Row ticked',
    description:
      'A white box with a tick and a stronger band, so that the choice is more than a shade.',
    sample: <RowSample isChecked look="bg-white/[0.08]" />,
  },
  {
    id: 'header-mixed',
    name: 'Header box, some ticked',
    description:
      'A dash in the header box while some rows of the tab are ticked, a tick when all are.',
    sample: <HeaderSample />,
  },
  {
    id: 'box-focus',
    name: 'Keyboard focus on a box',
    description: 'A white ring round the box, drawn at once.',
    sample: <RowSample isFocused look="" />,
  },
  {
    id: 'dragging',
    name: 'Row being dragged',
    description:
      'The row is lifted with a shadow and a lighter ground, and the rows under it make way as it passes.',
    sample: (
      <RowSample look="bg-neutral-700 shadow-[0_8px_24px_rgb(0_0_0/0.5)]" />
    ),
  },
  {
    id: 'pills',
    name: 'Status pills',
    description:
      'Three statuses, each a drawing and its words on its own ground: in progress, blocked and done.',
    sample: (
      <div className="flex flex-wrap gap-2">
        <span
          className={`${STATUS_PILL_SHAPE_CLASS} ${STATUS_PILL_CLASS['in-progress']}`}
        >
          <ScreenIcon className="size-3.5" name="spinner" />
          In progress
        </span>
        <span
          className={`${STATUS_PILL_SHAPE_CLASS} ${STATUS_PILL_CLASS.blocked}`}
        >
          <ScreenIcon className="size-3.5" name="blocked" />
          Blocked
        </span>
        <span
          className={`${STATUS_PILL_SHAPE_CLASS} ${STATUS_PILL_CLASS.done}`}
        >
          <ScreenIcon className="size-3.5" name="done" />
          Done
        </span>
      </div>
    ),
  },
]
