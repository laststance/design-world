import { memo } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { ChevronDownIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_BUTTON_CLASS,
  QUIET_BUTTON_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_BUTTON_CLASS,
  SAMPLE_CHIP_CLASS,
  SAMPLE_COLUMNS_CLASS,
  SAMPLE_HEADING_CLASS,
  SAMPLE_PANEL_CLASS,
  SAMPLE_WIDE_PANEL_CLASS,
} from './class-names.ts'

/** What {@link SamplePanel} draws. */
interface SamplePanelProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** What stands in the panel. */
  readonly children: ReactNode
  /** Whether the panel takes the whole width of its column, for words that a thumbnail would break. */
  readonly isWide?: boolean
}

/**
 * A little panel pinned in one state, for the state key. It is a picture, so it holds nothing that takes focus, and it
 * shows no number: the bars stand where a measured value would be.
 *
 * @param props - The sample's id, what stands in it and whether it takes the column's whole width.
 * @returns The sample panel.
 */
function SamplePanel({
  id,
  children,
  isWide = false,
}: SamplePanelProps): ReactElement {
  // A wide panel is the same card without the thumbnail's width limit
  const className = isWide ? SAMPLE_WIDE_PANEL_CLASS : SAMPLE_PANEL_CLASS
  return (
    <span className={className} data-sample={id}>
      {children}
    </span>
  )
}

/**
 * The main button pinned in one state the pointer or the keyboard gives it, or the quiet button that has nothing to do.
 *
 * @param props - The sample's id, the words and the pinned look: a key of {@link PINNED_BUTTON_CLASS}.
 * @returns The sample button.
 */
function SampleButton({
  id,
  label,
  pinned,
}: {
  readonly id: string
  readonly label: string
  readonly pinned: keyof typeof PINNED_BUTTON_CLASS
}): ReactElement {
  return (
    <span
      className={`${SAMPLE_BUTTON_CLASS} ${PINNED_BUTTON_CLASS[pinned]}`}
      data-sample={id}
    >
      {label}
    </span>
  )
}

/** A line of a sample: a word and, beside it, a bar where its value would stand. */
function SampleRow({ word }: { readonly word: string }): ReactElement {
  return (
    <span className="flex items-center gap-2">
      <span>{word}</span>
      <span className={`${SAMPLE_BAR_CLASS} w-8`} />
    </span>
  )
}

/**
 * The states of the specimen, named. The page above shows each of them as it happens; here each is held still beside its
 * name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'choosing',
    name: 'Choosing',
    description:
      'No run is on. Two buttons offer the crowded form and the staged flow, and the order is yours.',
    sample: (
      <SamplePanel id="choosing" isWide>
        {/* The page's own Try button, so that its label stands on one line as it does in the page */}
        <span className={QUIET_BUTTON_CLASS}>Try the crowded form</span>
        <span className={QUIET_BUTTON_CLASS}>Try the staged flow</span>
      </SamplePanel>
    ),
  },
  {
    id: 'working',
    name: 'Working',
    description:
      'You are doing the task. The clock runs, but it is not shown. A panel counts what is on the screen you look at.',
    sample: (
      <SamplePanel id="working">
        <span>Step 2 of 5</span>
        <span className={SAMPLE_HEADING_CLASS}>Delivery speed</span>
        <span className={`${SAMPLE_BAR_CLASS} w-full`} />
        <span className={`${SAMPLE_BAR_CLASS} w-3/4`} />
      </SamplePanel>
    ),
  },
  {
    id: 'submitted',
    name: 'Submitted',
    description:
      'You pressed Place order. The card gives your time, how often you looked at the task again, and what you missed, in words.',
    sample: (
      <SamplePanel id="submitted">
        <SampleRow word="Time" />
        <SampleRow word="Looked back" />
        <SampleRow word="Missed" />
      </SamplePanel>
    ),
  },
  {
    id: 'compared',
    name: 'Compared',
    description:
      'Both versions have a result. A table sets them in two columns, and a few sentences built from those numbers say what differs.',
    sample: (
      <SamplePanel id="compared">
        <span className={SAMPLE_COLUMNS_CLASS}>
          <span className={SAMPLE_HEADING_CLASS}>Crowded</span>
          <span className={SAMPLE_HEADING_CLASS}>Staged</span>
        </span>
        <span className={SAMPLE_COLUMNS_CLASS}>
          <span className={SAMPLE_BAR_CLASS} />
          <span className={SAMPLE_BAR_CLASS} />
        </span>
        <span className={SAMPLE_COLUMNS_CLASS}>
          <span className={SAMPLE_BAR_CLASS} />
          <span className={SAMPLE_BAR_CLASS} />
        </span>
      </SamplePanel>
    ),
  },
  {
    id: 'reset',
    name: 'Reset',
    description:
      'Reset clears both results, and a run that was on is dropped. No time is counted until you try a version.',
    sample: (
      <SamplePanel id="reset">
        <span className={SAMPLE_HEADING_CLASS}>Nothing measured</span>
        <span>Pick a version</span>
      </SamplePanel>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a main button (Next, Place order): it turns brighter. A touch screen has no hover.',
    sample: <SampleButton id="hover" label="Next" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a button or a field: a white outline stands off its edge, or round the whole row of a choice.',
    sample: <SampleButton id="focus" label="Next" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a main button: it turns darker for as long as it is held.',
    sample: <SampleButton id="press" label="Next" pinned="press" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'A button with nothing to do (Back on the first step) turns dashed and dim and keeps its place in the tab order.',
    sample: <SampleButton id="disabled" label="Back" pinned="disabled" />,
  },
  {
    id: 'task-open',
    name: 'Task card open',
    description:
      'The task is on the page. It is open when a run starts, and that first reading does not count against you.',
    sample: (
      <SamplePanel id="task-open">
        <span className={SAMPLE_CHIP_CLASS}>
          <ChevronDownIcon className="mr-1 inline-block size-3.5 align-text-bottom" />
          Show the task
        </span>
        <span className={`${SAMPLE_BAR_CLASS} w-full`} />
        <span className={`${SAMPLE_BAR_CLASS} w-5/6`} />
        <span className={`${SAMPLE_BAR_CLASS} w-2/3`} />
      </SamplePanel>
    ),
  },
  {
    id: 'task-closed',
    name: 'Task card closed',
    description:
      'The task is out of sight. Each time you open it again is one look back at the task.',
    sample: (
      <SamplePanel id="task-closed">
        <span className={SAMPLE_CHIP_CLASS}>▸ Show the task</span>
      </SamplePanel>
    ),
  },
]

/**
 * The key of the specimen's states: a list with a pinned sample of each state beside its name and a sentence. The page
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a press re-renders the page on its own and leaves the
 * key alone. The specimen draws it under the results.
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
      intro="Every state of the specimen, held still and named. Try a version above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
