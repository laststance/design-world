import { memo } from 'react'
import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { INVITE_ERROR } from './checklist-model.ts'
import {
  FIELD_ERROR_CLASS,
  ITEM_CLASS,
  ITEM_STATUS_CLASS,
  ITEM_TEXT_CLASS,
  ITEM_TITLE_CLASS,
  MARK_CLASS,
} from './class-names.ts'
import { SampleButton, SampleCard } from './SampleParts.tsx'

/** What {@link SampleItem} draws. */
interface SampleItemProps {
  /** The id the sample carries as `data-sample`. */
  readonly id: string
  /** Whether the row is held done. */
  readonly isDone: boolean
}

/**
 * A row of the checklist held still, for the state key: the same mark, title and word as a real row, to do or done. It is
 * a picture, so it holds nothing that takes focus.
 *
 * @param props - The sample's id and whether the row is done.
 * @returns The sample row.
 */
function SampleItem({ id, isDone }: SampleItemProps): ReactElement {
  const doneAttribute = isDone ? '' : undefined
  return (
    <div className={ITEM_CLASS} data-done={doneAttribute} data-sample={id}>
      <span className={MARK_CLASS} data-done={doneAttribute}>
        <CheckIcon className="size-3.5" />
      </span>
      <div className={ITEM_TEXT_CLASS}>
        <p className={ITEM_TITLE_CLASS}>Invite a teammate</p>
        <p className={ITEM_STATUS_CLASS} data-done={doneAttribute}>
          {isDone ? 'Done' : 'To do'}
        </p>
      </div>
    </div>
  )
}

/**
 * The states of the setup checklist, named. The checklist above shows each of them as it happens; here each is held still
 * beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Nothing done yet',
    description:
      'Every item is to do and no segment is filled. The checklist is there, and nothing makes the reader start.',
    sample: (
      <SampleCard
        buttons={[{ name: 'Dismiss checklist', look: 'quiet' }]}
        count="0 of 4 done"
        id="empty"
        reached={0}
        title="Set up Madderwren"
      />
    ),
  },
  {
    id: 'item-to-do',
    name: 'Item to do',
    description:
      'An empty ring, the word To do, and a Show me button that moves focus to the control that does it.',
    sample: <SampleItem id="item-to-do" isDone={false} />,
  },
  {
    id: 'item-done',
    name: 'Item done',
    description:
      'A green disc with a tick, the word Done and a green border. The row ticks itself when the reader does the real thing.',
    sample: <SampleItem id="item-done" isDone />,
  },
  {
    id: 'in-progress',
    name: 'In progress',
    description:
      'Some items are done: the count and the filled segments say how many, and the live region says it in words.',
    sample: (
      <SampleCard
        buttons={[{ name: 'Dismiss checklist', look: 'quiet' }]}
        count="2 of 4 done"
        id="in-progress"
        reached={2}
        title="Set up Madderwren"
      />
    ),
  },
  {
    id: 'all-set',
    name: 'All set',
    description:
      'Every item is done. The heading says the reader is all set, and Dismiss becomes Hide checklist.',
    sample: (
      <SampleCard
        buttons={[{ name: 'Hide checklist', look: 'quiet' }]}
        count="4 of 4 done"
        id="all-set"
        reached={4}
        title="You are all set"
      />
    ),
  },
  {
    id: 'dismissed',
    name: 'Set aside',
    description:
      'Dismiss checklist closes it at any time. A line and a Show checklist button stay, and the count keeps growing behind them.',
    sample: (
      <SampleCard
        buttons={[{ name: 'Show checklist', look: 'primary' }]}
        count={null}
        id="dismissed"
        reached={null}
        title="Set aside: 2 of 4 done"
      />
    ),
  },
  {
    id: 'error',
    name: 'Error',
    description:
      'An address that is not one is refused in words under its field, in rose, and the invite item stays to do.',
    sample: (
      <div className="flex flex-col gap-1" data-sample="error">
        <span className="flex h-11 items-center rounded-md border border-rose-400 bg-neutral-950 px-3 text-sm text-neutral-50">
          sam@example
        </span>
        <p className={FIELD_ERROR_CLASS}>{INVITE_ERROR}</p>
      </div>
    ),
  },
  {
    id: 'disabled',
    name: 'Nothing to do',
    description:
      'New note after the third note: it goes dashed and dim, keeps its place in the tab order, and says why in the live region.',
    sample: <SampleButton look="disabled">New note</SampleButton>,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button: its border and surface get lighter. A touch screen has no hover.',
    sample: <SampleButton look="hover">Show me</SampleButton>,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a button, a field or the switch: a white outline stands off its edge.',
    sample: <SampleButton look="focus">Show me</SampleButton>,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: its border turns brighter.',
    sample: <SampleButton look="press">Show me</SampleButton>,
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'With less motion asked for, the segments, the ticks and the switch change at once. Nothing fades or slides.',
    sample: (
      <SampleCard
        buttons={[]}
        count="Motion: reduced"
        id="reduced-motion"
        reached={3}
        title="Ticks appear at once"
      />
    ),
  },
]

/**
 * The key of the checklist's states: a list with a pinned sample of each state beside its name and a sentence. The
 * checklist above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: an action re-renders the page and leaves the key alone.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <ChecklistKey />
 * ```
 */
export const ChecklistKey = memo(function ChecklistKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the checklist, held still and named. Use the cards above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
