import type { ReactElement } from 'react'

import { ControlStatesSample } from '../shared/ControlStatesSample.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PILL_CLASS,
  PILL_TONE,
  ROWS_CLASS,
  SAMPLE_PANEL_CLASS,
} from './task-results-class-names.ts'
import { TASK_ROWS } from './task-results-model.ts'
import type { RowKind, TaskRow } from './task-results-model.ts'
import { TaskRowView } from './TaskRowView.tsx'

/**
 * Finds the row of the made-up task that a sample draws.
 *
 * @param place - The step's place in the task.
 * @returns The step.
 * @throws When the task has no step there.
 */
function rowAt(place: number): TaskRow {
  const row = TASK_ROWS[place]
  // A place outside the task is a mistake of the key
  if (row === undefined) {
    throw new Error(`The task has no step at ${String(place)}.`)
  }
  return row
}

/**
 * The sample of one kind of row: the row on the card's own surface, held still.
 *
 * @param props - The step's place and the kind to show it in.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <RowSample kind="done" place={0} />
 * ```
 */
function RowSample({
  place,
  kind,
}: {
  readonly place: number
  readonly kind: RowKind
}): ReactElement {
  return (
    <div className={SAMPLE_PANEL_CLASS}>
      <TaskRowView kind={kind} row={rowAt(place)} />
    </div>
  )
}

/** The states of the task, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'queued',
    name: 'Queued',
    description:
      'A dashed empty circle and a plain word on the right: "Next" for the step that follows the running one, "Queued" for the rest.',
    sample: <RowSample kind="next" place={3} />,
  },
  {
    id: 'running',
    name: 'Running with a fraction',
    description:
      'A ring that turns (still under reduced motion) and a live fraction in the accent colour on the right.',
    sample: <RowSample kind="running" place={2} />,
  },
  {
    id: 'done',
    name: 'Finished with a figure',
    description:
      'A check in a tinted circle, the sentence in the past tense and a grey result figure instead of a time.',
    sample: <RowSample kind="done" place={0} />,
  },
  {
    id: 'all-done',
    name: 'All done',
    description:
      'Every row has its check and its figure, and the pill in the header changes from Running to Done.',
    sample: (
      <div className={SAMPLE_PANEL_CLASS}>
        <div className="flex items-center justify-between gap-2 border-b border-neutral-200 py-2.5">
          <span className="text-sm font-semibold text-neutral-900">Studio</span>
          <span className={`${PILL_CLASS} ${PILL_TONE.done}`}>
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-current"
            />
            Done
          </span>
        </div>
        <div className={ROWS_CLASS}>
          {TASK_ROWS.map((row) => (
            <TaskRowView key={row.id} kind="done" row={row} />
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'failed',
    name: 'A failed row',
    description:
      'A cross in a red circle and "Stopped" in red. The steps after it say "Not run", and the pill says Stopped.',
    sample: <RowSample kind="failed" place={2} />,
  },
  {
    id: 'controls',
    name: 'Hover, press and focus on a control',
    description:
      'A hovering pointer lightens the control, a press darkens it and its words give a little, and the keyboard draws a white ring.',
    sample: <ControlStatesSample />,
  },
]

/**
 * The key of the task's states: each look held still on the card's own surface, with its name and one sentence. The live
 * card above it is the real thing; this is the page naming what each look is.
 *
 * The task steps specimen draws it under its controls. Every sample is hidden from assistive technology and holds no
 * control, so that Tab never lands on a picture.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <TaskResultsKey />
 * ```
 */
export function TaskResultsKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the card above, held still and named."
      states={NAMED_STATES}
    />
  )
}
