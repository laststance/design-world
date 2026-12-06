import type { ReactElement } from 'react'

import {
  PINNED_CLOSE_ON_DARK_CLASS,
  PINNED_QUIET_BUTTON_CLASS,
  SAMPLE_BUTTON_SHAPE_CLASS,
  SAMPLE_CLOSE_SHAPE_CLASS,
} from '../shared/overlay-class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  OPENER_CAP_CLASS,
  SAMPLE_CAP_CLASS,
  SAMPLE_CLASS,
  SAMPLE_ROW_CLASS,
} from './class-names.ts'

/**
 * A row of a sample: words at the start and caps at the end, as the dialog draws a shortcut.
 *
 * @param props - The words and the caps.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <SampleRow caps={['Ctrl', 'D']} words="Duplicate" />
 * ```
 */
function SampleRow({
  words,
  caps,
}: {
  readonly words: string
  readonly caps: readonly string[]
}): ReactElement {
  return (
    <span className={`${SAMPLE_ROW_CLASS} flex-wrap`}>
      <span>{words}</span>
      <span className="inline-flex gap-1">
        {caps.map((cap) => (
          <span className={SAMPLE_CAP_CLASS} key={cap}>
            {cap}
          </span>
        ))}
      </span>
    </span>
  )
}

/** The states of the dialog and its opener, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'A button on the page opens the list, and the question-mark key opens it from anywhere but a field. The cap on the button names the key.',
    sample: (
      <span
        className={`${SAMPLE_BUTTON_SHAPE_CLASS} ${PINNED_QUIET_BUTTON_CLASS.rest}`}
      >
        Keyboard shortcuts
        <span className={OPENER_CAP_CLASS}>?</span>
      </span>
    ),
  },
  {
    id: 'chord',
    name: 'A chord',
    description:
      'Each key of a chord is a cap of its own, side by side. A screen reader hears the word plus between them.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <SampleRow caps={['Ctrl', 'Shift', 'N']} words="New note" />
      </span>
    ),
  },
  {
    id: 'single',
    name: 'A single key',
    description:
      'A shortcut of one key holds one cap. Because it is a printable character it waits outside fields.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <SampleRow caps={['/']} words="Find" />
      </span>
    ),
  },
  {
    id: 'close-hover',
    name: 'Close hover',
    description: 'The close control takes a lighter ground under the pointer.',
    sample: (
      <span
        className={`${SAMPLE_CLOSE_SHAPE_CLASS} ${PINNED_CLOSE_ON_DARK_CLASS.hover}`}
      >
        <CloseIcon className="size-4" />
      </span>
    ),
  },
  {
    id: 'close-focus',
    name: 'Close focus',
    description:
      'Focus lands on the close control when the list opens, and a white ring stands off it.',
    sample: (
      <span
        className={`${SAMPLE_CLOSE_SHAPE_CLASS} ${PINNED_CLOSE_ON_DARK_CLASS.focus}`}
      >
        <CloseIcon className="size-4" />
      </span>
    ),
  },
  {
    id: 'one-column',
    name: 'Narrow: one column',
    description:
      'Under 768 px the two columns stack in one, in the same reading order, and the body scrolls inside the dialog.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <SampleRow caps={['Ctrl', 'N']} words="New" />
        <SampleRow caps={['/']} words="Find" />
        <SampleRow caps={['Ctrl', 'D']} words="Copy" />
      </span>
    ),
  },
  {
    id: 'typing',
    name: 'Typing in the field',
    description:
      'The question mark typed in the search field is a character and opens nothing.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <span className="rounded border border-white/20 px-2 py-1">
          Why is the sky blue?
        </span>
      </span>
    ),
  },
]

/**
 * The key of the dialog's states: the opener, a chord, a single key, the close control in hover and focus, the narrow
 * single column and the field that keeps its question mark, each pinned and named.
 *
 * The keyboard shortcuts dialog specimen draws it under its page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="The page above is the real thing. Each look of the opener, the caps and the close control is held still here and named."
      states={NAMED_STATES}
    />
  )
}
