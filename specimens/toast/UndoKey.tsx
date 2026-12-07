import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { SAMPLE_HOST_CLASS } from './toast-class-names.ts'
import {
  MARK_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_FOLLOW_UP_CLASS,
  SAMPLE_FOLLOW_UPS_CLASS,
  SEPARATOR_CLASS,
} from './undo-class-names.ts'

/** What {@link SampleToast} draws. */
interface SampleToastProps {
  /** The message. */
  readonly message: string
  /** The classes that hold the first follow-up in a state; none at rest. */
  readonly goLook?: string
  /** The classes that hold the second follow-up in a state; none at rest. */
  readonly restoreLook?: string
  /** Whether the card has its two follow-ups. */
  readonly hasFollowUps?: boolean
  /** The small line that says whether the timer waits. */
  readonly caption?: string
}

/**
 * A small undo toast held in one state, for the key. It is a picture, so nothing in it takes focus.
 *
 * @param props - The message, the look of each follow-up, whether it has them and the line about the timer.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleToast message="Orchard moved to the trash" />
 * ```
 */
function SampleToast({
  message,
  goLook = '',
  restoreLook = '',
  hasFollowUps = true,
  caption = '',
}: SampleToastProps): ReactElement {
  return (
    <span className={SAMPLE_CARD_CLASS}>
      <span className="flex items-center gap-2">
        <span className={`${MARK_CLASS} size-5`}>
          <CheckIcon className="size-3" />
        </span>
        <span className="font-semibold">{message}</span>
      </span>
      {hasFollowUps ? (
        <span className={SAMPLE_FOLLOW_UPS_CLASS}>
          <span className={`${SAMPLE_FOLLOW_UP_CLASS} ${goLook}`}>
            Go to trash
          </span>
          <span className={SEPARATOR_CLASS} />
          <span className={`${SAMPLE_FOLLOW_UP_CLASS} ${restoreLook}`}>
            Restore
          </span>
        </span>
      ) : null}
      {caption === '' ? null : (
        <span className="ps-7 text-neutral-600">{caption}</span>
      )}
    </span>
  )
}

/** The states of the toast, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'moved',
    name: 'Shown after the move',
    description:
      'The toast does not ask first. It says the workspace is in the trash and offers two follow-ups on a row of their own: one goes there, one undoes it.',
    sample: (
      <span className={SAMPLE_HOST_CLASS}>
        <SampleToast message="Orchard moved to the trash" />
      </span>
    ),
  },
  {
    id: 'hover',
    name: 'Follow-up hover',
    description: 'A follow-up takes a pale ground under the pointer.',
    sample: (
      <span className={SAMPLE_HOST_CLASS}>
        <SampleToast goLook="bg-blue-50" message="Orchard moved to the trash" />
      </span>
    ),
  },
  {
    id: 'focus',
    name: 'Follow-up focus',
    description:
      'A blue ring stands off the follow-up for the keyboard, and the timer waits while the focus is on the toast.',
    sample: (
      <span className={SAMPLE_HOST_CLASS}>
        <SampleToast
          caption="Timer paused"
          message="Orchard moved to the trash"
          restoreLook="outline-2 outline-offset-2 outline-blue-800"
        />
      </span>
    ),
  },
  {
    id: 'press',
    name: 'Follow-up press',
    description:
      'The follow-up takes a deeper blue ground than under the pointer and darkens while it is held down.',
    sample: (
      <span className={SAMPLE_HOST_CLASS}>
        <SampleToast
          goLook="bg-blue-100 brightness-[.82]"
          message="Orchard moved to the trash"
        />
      </span>
    ),
  },
  {
    id: 'restored',
    name: 'Restored',
    description:
      'Restore puts the workspace back in its own place in the list and the toast changes to a short confirmation with no follow-ups. Focus goes to the restored row.',
    sample: (
      <span className={SAMPLE_HOST_CLASS}>
        <SampleToast
          hasFollowUps={false}
          message="Orchard is back in the list"
        />
      </span>
    ),
  },
  {
    id: 'gone',
    name: 'Left by itself',
    description:
      'After ten seconds the toast goes. The workspace is still in the trash, with a Put back button of its own.',
    sample: (
      <span className="block w-full rounded-md border border-dashed border-white/20 p-2 text-xs text-neutral-200">
        Trash (1): Orchard, with a Put back button.
      </span>
    ),
  },
]

/**
 * The key of the undo toast's states: shown after the move, a follow-up in hover, focus and press, restored, and gone,
 * each pinned and named.
 *
 * The undo toast specimen draws it under its page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <UndoKey />
 * ```
 */
export function UndoKey(): ReactElement {
  return (
    <StateKeyList
      intro="Move to trash above raises the real toast. Each look of it is held still here and named."
      states={NAMED_STATES}
    />
  )
}
