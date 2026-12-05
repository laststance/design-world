import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_CELL_CLASS,
  SAMPLE_CELL_BASE_CLASS,
  SAMPLE_EDITOR_CLASS,
} from './class-names.ts'

/** What {@link SampleCell} draws. */
interface SampleCellProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The state the sample is pinned in: a key of {@link PINNED_CELL_CLASS}. */
  readonly pinned: keyof typeof PINNED_CELL_CLASS
  /** What the cell shows. */
  readonly text: string
}

/**
 * A cell pinned in one state, for the state key: the same face as a real cell, with the state held on by plain classes
 * instead of by the pointer, the keyboard or the sheet.
 *
 * @param props - The sample's id, its pinned state and its text.
 * @returns The sample cell.
 */
function SampleCell({ id, pinned, text }: SampleCellProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_CELL_BASE_CLASS} ${PINNED_CELL_CLASS[pinned]}`}
      data-sample={id}
    >
      <span className="min-w-0 truncate">{text}</span>
    </div>
  )
}

/**
 * The states of the sheet, named. The grid above shows each of them as it is used; here each is held still beside its
 * name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: 'Idle',
    description: 'A cell nobody is touching: a dark surface and thin lines.',
    sample: <SampleCell id="idle" pinned="idle" text="1,200" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the cell: its surface gets a little lighter. A touch screen has no hover.',
    sample: <SampleCell id="hover" pinned="hover" text="1,200" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is in the cell: a white outline runs along the inside of its edge.',
    sample: <SampleCell id="focus" pinned="focus" text="1,200" />,
  },
  {
    id: 'selected-cell',
    name: 'Selected cell',
    description:
      'The cell that takes what you type has a thin ring, and the name box shows its address.',
    sample: (
      <SampleCell id="selected-cell" pinned="selectedCell" text="1,200" />
    ),
  },
  {
    id: 'selected-range',
    name: 'Selected range',
    description:
      'Several cells are selected: they share one tint, the cell that takes typing keeps its ring, and the name box shows the block, such as B2:D4.',
    sample: (
      <div className="grid grid-cols-2">
        <SampleCell
          id="selected-range-active"
          pinned="selectedCell"
          text="1,200"
        />
        <SampleCell id="selected-range" pinned="selectedRange" text="1,200" />
      </div>
    ),
  },
  {
    id: 'editing',
    name: 'Editing',
    description:
      'The cell holds an editor with what you are typing, and the formula bar shows the same text. Enter finishes, Escape drops it.',
    sample: (
      <div className={SAMPLE_EDITOR_CLASS} data-sample="editing">
        =B2*1.1
        <span className="ml-px h-4 w-px bg-white" />
      </div>
    ),
  },
  {
    id: 'formula',
    name: 'Formula',
    description:
      'A cell whose content starts with = shows the result and an fx mark; the formula bar shows the formula.',
    sample: <SampleCell id="formula" pinned="formula" text="3,600" />,
  },
  {
    id: 'wrong-formula',
    name: 'Error: wrong formula',
    description:
      'A formula that cannot be read, divides by zero, uses an unknown name, points off the sheet or does arithmetic on text shows a red code, and the status says what is wrong.',
    sample: <SampleCell id="wrong-formula" pinned="error" text="#DIV/0!" />,
  },
  {
    id: 'circular-reference',
    name: 'Error: circular reference',
    description:
      'A formula that depends on its own result, directly or through other cells, shows #CIRCULAR!, and the status names the loop.',
    sample: (
      <SampleCell id="circular-reference" pinned="error" text="#CIRCULAR!" />
    ),
  },
  {
    id: 'after-paste',
    name: 'After paste',
    description:
      'The block just pasted keeps a green tint until the next move, and the status says how many rows and columns went in.',
    sample: <SampleCell id="after-paste" pinned="pasted" text="45" />,
  },
  {
    id: 'copied',
    name: 'Copied',
    description:
      'The block that was copied keeps dashed edges until Escape, an edit or a new copy.',
    sample: <SampleCell id="copied" pinned="copied" text="1,200" />,
  },
  {
    id: 'recalculated',
    name: 'Recalculated',
    description:
      'A cell that depends on the cell you just changed has a dotted underline until the next move.',
    sample: <SampleCell id="recalculated" pinned="recalculated" text="3,300" />,
  },
]

/**
 * The key of the sheet's states: a list with a pinned sample of each state beside its name and a sentence. The grid
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: typing re-renders the sheet on every key and leaves the
 * key alone. The specimen draws it under the grid.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the sheet, held still and named. Use the grid above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
