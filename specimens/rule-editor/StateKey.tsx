import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_ICON_BUTTON_CLASS,
  PINNED_POPUP_CLASS,
  SAMPLE_BUTTON_CLASS,
  SAMPLE_EMPTY_CLASS,
  SAMPLE_GROUP_CLASS,
  SAMPLE_ITEM_CLASS,
  SAMPLE_LIST_CLASS,
  SAMPLE_NOTE_CLASS,
  SAMPLE_POPUP_BASE_CLASS,
  SAMPLE_ROW_BASE_CLASS,
  SAMPLE_ROW_TONE_CLASS,
  SAMPLE_SHAPE_CLASS,
  SAMPLE_VALUE_CLASS,
} from './class-names.ts'
import { CaretsIcon, PlusIcon } from './icons.tsx'

/** What {@link SampleRow} draws. */
interface SampleRowProps {
  /** The look of the whole row: at rest, with a value that fails, or locked. */
  readonly tone?: keyof typeof SAMPLE_ROW_TONE_CLASS
  /** The look of the shape that stands for the value. */
  readonly value?: keyof typeof SAMPLE_VALUE_CLASS
  /** The line of small print under the row, if it has one. */
  readonly note?: keyof typeof SAMPLE_NOTE_CLASS
}

/**
 * A row of the rule drawn as a small picture for the key: two shapes for the pop-ups, one for the value and two round ones
 * for the buttons, the whole row in the look of its state. It holds no text and nothing that takes focus.
 *
 * The samples of the key draw one or more of them.
 *
 * @param props - The look of the row, of its value and its note.
 * @returns The picture of a row.
 */
function SampleRow({
  tone = 'rest',
  value = 'rest',
  note,
}: SampleRowProps): ReactElement {
  return (
    <div className="flex w-full flex-col gap-1">
      <div
        className={`${SAMPLE_ROW_BASE_CLASS} ${SAMPLE_ROW_TONE_CLASS[tone]}`}
      >
        <span className={SAMPLE_SHAPE_CLASS} />
        <span className={SAMPLE_SHAPE_CLASS} />
        <span
          className={`h-5 min-w-4 flex-1 rounded-sm border ${SAMPLE_VALUE_CLASS[value]}`}
        />
        <span className={SAMPLE_BUTTON_CLASS} />
        <span className={SAMPLE_BUTTON_CLASS} />
      </div>
      {note === undefined ? null : <span className={SAMPLE_NOTE_CLASS[note]} />}
    </div>
  )
}

/**
 * A pop-up button pinned in one state, for the key: the same shape and colours as a real pop-up button, with the state
 * held on by plain classes instead of by the pointer or the keyboard.
 *
 * @param props - The sample's id and the state it is pinned in.
 * @returns The sample button.
 */
function SamplePopUp({
  id,
  pinned,
}: {
  readonly id: string
  readonly pinned: keyof typeof PINNED_POPUP_CLASS
}): ReactElement {
  return (
    <span
      className={`${SAMPLE_POPUP_BASE_CLASS} ${PINNED_POPUP_CLASS[pinned]}`}
      data-sample={id}
    >
      Name
      <CaretsIcon size={14} />
    </span>
  )
}

/**
 * The states of the rule editor, named. The editor above shows each of them as it is used (the buttons under "Start from"
 * load the ones that take a rule to reach); here each is held still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'No rules',
    description:
      'The list holds no row, so only an Add button is left and every file is shown.',
    sample: (
      <div className={SAMPLE_EMPTY_CLASS} data-sample="empty">
        <span>No rules</span>
        <span
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 ${PINNED_ICON_BUTTON_CLASS.rest}`}
        >
          <PlusIcon size={12} />
          Add
        </span>
      </div>
    ),
  },
  {
    id: 'one-rule',
    name: 'One rule',
    description:
      'One row: a criterion, an operator and a value, with a minus and a plus at its end.',
    sample: <SampleRow />,
  },
  {
    id: 'several-rules',
    name: 'Several rules',
    description:
      'Rows stack under one line that says whether all, any or none of them must match.',
    sample: (
      <div className="flex w-full flex-col gap-1">
        <SampleRow />
        <SampleRow />
        <SampleRow />
      </div>
    ),
  },
  {
    id: 'nested-group',
    name: 'Nested group',
    description:
      'A group stands in under its own line, with a rule down its left edge, and has its own match.',
    sample: (
      <div className="flex w-full flex-col gap-1">
        <SampleRow />
        <div className={SAMPLE_GROUP_CLASS}>
          <SampleRow />
          <SampleRow />
        </div>
      </div>
    ),
  },
  {
    id: 'empty-value',
    name: 'Empty value',
    description:
      'A value not yet entered has a dashed field and a line that says the rule filters nothing yet.',
    sample: <SampleRow note="hint" value="empty" />,
  },
  {
    id: 'invalid-value',
    name: 'Invalid value',
    description:
      'A value that cannot be used turns the row and its field rose and says why in words under the field.',
    sample: <SampleRow note="error" tone="invalid" value="invalid" />,
  },
  {
    id: 'no-match',
    name: 'No match',
    description:
      'When the rules keep every file out, the results say so in words and what to do next.',
    sample: (
      <div className={SAMPLE_EMPTY_CLASS} data-sample="no-match">
        <span>0 of 14</span>
        <span>No file matches</span>
      </div>
    ),
  },
  {
    id: 'locked-row',
    name: 'Locked row',
    description:
      'A row the folder sets is dashed and dim, its controls are disabled and it says Locked in words.',
    sample: <SampleRow tone="locked" />,
  },
  {
    id: 'rule-full',
    name: 'Rule full',
    description:
      'At ten rows the add buttons turn dashed and dim. They still take focus, and a sentence says why nothing was added.',
    sample: (
      <span
        className="inline-flex size-9 items-center justify-center rounded-md border border-dashed border-white/15 bg-transparent text-neutral-400"
        data-sample="rule-full"
      >
        <PlusIcon />
      </span>
    ),
  },
  {
    id: 'open-pop-up',
    name: 'Pop-up open',
    description:
      'The list opens over the row. The item under the pointer or the arrows is white on black, and the chosen one has a check.',
    sample: (
      <div className={SAMPLE_LIST_CLASS} data-sample="open-pop-up">
        <div className={SAMPLE_ITEM_CLASS}>Name</div>
        <div className={`${SAMPLE_ITEM_CLASS} bg-white text-neutral-950`}>
          Kind
        </div>
        <div className={SAMPLE_ITEM_CLASS}>Size</div>
      </div>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a pop-up or a button: its border and its surface get lighter. A touch screen has no hover.',
    sample: <SamplePopUp id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a control: a white outline stands off its edge.',
    sample: <SamplePopUp id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a control: it turns darker and its border brighter.',
    sample: <SamplePopUp id="press" pinned="press" />,
  },
]

/**
 * The key of the rule editor's states: a list with a small picture of each state beside its name and a sentence. The editor
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a keystroke in a value re-renders the editor and leaves
 * the key alone. The specimen draws it under the results.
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
      intro="Every state of the rule editor, held still and named. Use the editor above, and the Start from buttons, to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
