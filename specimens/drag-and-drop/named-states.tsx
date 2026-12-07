import type { ReactElement, ReactNode } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  INSERT_LINE_CLASS,
  PINNED_GRIP_CLASS,
  SAMPLE_DROPPED_CLASS,
  SAMPLE_GHOST_CLASS,
  SAMPLE_GRIP_CLASS,
  SAMPLE_LOCKED_CLASS,
  SAMPLE_ROW_CLASS,
  SAMPLE_SLOT_CLASS,
  STATUS_WORD_CLASS,
  ZONE_MARK_CLASS,
  ZONE_NO_CLASS,
  ZONE_YES_CLASS,
} from './class-names.ts'
import { GripDots } from './GripDots.tsx'

/** What {@link SampleRow} draws. */
interface SampleRowProps {
  /** The task's words. */
  readonly title: string
  /** The classes of the row: its look in the state the sample holds. */
  readonly className?: string
  /** The pinned look of the grip: a key of {@link PINNED_GRIP_CLASS}. */
  readonly grip?: keyof typeof PINNED_GRIP_CLASS
  /** The word of the row's state, if it has one. */
  readonly word?: string
}

/**
 * A row of the list held still in one state: the same box, grip and words as the real row, with the state held on by plain
 * classes instead of by the pointer, the keyboard or a drag.
 *
 * @param props - The words, the look of the row and of its grip, and the word of its state.
 * @returns The sample.
 */
function SampleRow({
  title,
  className = SAMPLE_ROW_CLASS,
  grip = 'rest',
  word,
}: SampleRowProps): ReactElement {
  return (
    <div className={className}>
      <span className={`${SAMPLE_GRIP_CLASS} ${PINNED_GRIP_CLASS[grip]}`}>
        <GripDots />
      </span>
      <span className="min-w-0 flex-1">{title}</span>
      {word === undefined ? null : (
        <span className={STATUS_WORD_CLASS}>{word}</span>
      )}
    </div>
  )
}

/** What {@link Stack} draws. */
interface StackProps {
  /** The rows and what lies between them. */
  readonly children: ReactNode
}

/**
 * A few rows one under another with the gap of the real list, and room above and below for what the key draws against
 * them.
 *
 * @param props - The rows.
 * @returns The stack.
 */
function Stack({ children }: StackProps): ReactElement {
  return <div className="relative flex flex-col gap-2">{children}</div>
}

/**
 * The states of the drag, named. The list above shows each of them as it is used; the key under it holds each still beside
 * its name and a sentence. A look that the list marks with an attribute is held on by plain classes here, so that a
 * sample and the real row cannot drift apart.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'Each row has a grip of dots that says it can be picked up. The pointer turns into an open hand over it.',
    sample: (
      <Stack>
        <SampleRow title="Draft the brief" />
        <SampleRow title="Send invoice" />
        <SampleRow title="Review files" />
      </Stack>
    ),
  },
  {
    id: 'grip-hover',
    name: 'Grab handle hover',
    description:
      'The grip brightens and the pointer shows an open hand. A touch screen has no hover.',
    sample: (
      <Stack>
        <SampleRow title="Send invoice" grip="hover" />
        <SampleRow title="Review files" />
      </Stack>
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The grip is a button, so the keyboard reaches it: Tab to one and a white outline stands off it. Space picks the row up.',
    sample: (
      <Stack>
        <SampleRow title="Send invoice" />
        <SampleRow title="Review files" grip="focus" />
      </Stack>
    ),
  },
  {
    id: 'picked-up',
    name: 'Picked up',
    description:
      'The row lifts with a shadow and a tilt, and says so in a word. Its slot stays open as a dashed box so that the list does not jump.',
    sample: (
      <Stack>
        <SampleRow title="Draft the brief" />
        <SampleRow
          className={SAMPLE_SLOT_CLASS}
          title="Send invoice"
          word="Picked up"
        />
        <SampleRow title="Review files" />
        <div className="ms-6 -mt-14 -rotate-2">
          <SampleRow className={SAMPLE_GHOST_CLASS} title="Send invoice" />
        </div>
      </Stack>
    ),
  },
  {
    id: 'dragging',
    name: 'Dragging over a target',
    description:
      'A copy follows the pointer. A blue line shows where the drop will land, between the first and the second row.',
    sample: (
      <Stack>
        <SampleRow title="Draft the brief" />
        <div
          aria-hidden="true"
          className={`${INSERT_LINE_CLASS} static -my-1.5`}
        />
        <SampleRow title="Review files" />
        <SampleRow
          className={SAMPLE_SLOT_CLASS}
          title="Send invoice"
          word="Picked up"
        />
      </Stack>
    ),
  },
  {
    id: 'accepting',
    name: 'Drop target accepting',
    description:
      'A place that takes the item says yes in words, with a tick and a solid blue edge, before the item is released.',
    sample: (
      <div className={ZONE_YES_CLASS}>
        <span className={`${ZONE_MARK_CLASS} text-blue-300`}>
          <span className="text-neutral-950">
            <CheckIcon className="size-4" />
          </span>
        </span>
        Drop to move to Today
      </div>
    ),
  },
  {
    id: 'refusing',
    name: 'Drop target refusing',
    description:
      'A place that does not take the item says no in words, with a cross and a dashed rose edge. Releasing there sends the item back to its slot.',
    sample: (
      <div className={ZONE_NO_CLASS}>
        <span className={`${ZONE_MARK_CLASS} text-rose-300`}>
          <span className="text-neutral-950">
            <CloseIcon className="size-4" />
          </span>
        </span>
        Archive is read-only
      </div>
    ),
  },
  {
    id: 'dropped',
    name: 'Dropped',
    description:
      'The row rests in its new place with a blue edge and the word Moved. The line under the list says where it went, and Undo puts it back.',
    sample: (
      <div className="flex flex-col items-start gap-2">
        <div className="w-full">
          <SampleRow
            className={SAMPLE_DROPPED_CLASS}
            title="Send invoice"
            word="Moved"
          />
        </div>
        <p className="text-sm text-neutral-200">
          Send invoice moved to 1 of 3, the first place.
        </p>
        <span className={QUIET_BUTTON_CLASS}>Undo move</span>
      </div>
    ),
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'A locked row has no grip to press and cannot be moved. The reason is given in words.',
    sample: (
      <div className={SAMPLE_LOCKED_CLASS}>
        <span className="min-w-0 flex-1">Sign contract</span>
        <span className={STATUS_WORD_CLASS}>Locked: signed</span>
      </div>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every moment of a drag, held still and named. Drag a grip in the list above to see each one as it happens; the zones that accept and refuse belong to a list that sends rows to other places.'
