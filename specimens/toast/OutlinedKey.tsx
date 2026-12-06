import type { ReactElement } from 'react'

import { CloseIcon } from '../shared/overlay-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  LOOK,
  SAMPLE_BADGE_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_CORNER_CLASS,
} from './outlined-class-names.ts'
import { toastWords } from './outlined-model.ts'
import type { ToastKind } from './outlined-model.ts'
import { SAMPLE_HOST_CLASS } from './toast-class-names.ts'
import { ExclamationIcon } from './toast-icons.tsx'

/** What {@link SampleToast} draws. */
interface SampleToastProps {
  /** The outcome the sample reports. */
  readonly kind: ToastKind
  /** The small line under the words. */
  readonly caption: string
  /** The classes that hold the close control in a state; none at rest. */
  readonly closeLook?: string
}

/**
 * A small outlined toast held in one state, for the key. It is a picture, so nothing in it takes focus.
 *
 * @param props - The outcome, the line under the words and the look of the close control.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleToast caption="Timer paused" kind="success" />
 * ```
 */
function SampleToast({
  kind,
  caption,
  closeLook = '',
}: SampleToastProps): ReactElement {
  return (
    <span className={SAMPLE_HOST_CLASS}>
      <span className={`${SAMPLE_CARD_CLASS} ${LOOK[kind].card}`}>
        <span className={`${SAMPLE_BADGE_CLASS} ${LOOK[kind].badge}`}>
          {kind === 'success' ? <CheckIcon className="size-4" /> : null}
          {kind === 'error' ? <CloseIcon className="size-4" /> : null}
          {kind === 'warning' ? <ExclamationIcon className="size-4" /> : null}
        </span>
        <span className="font-medium">{toastWords(kind)}</span>
        <span>{caption}</span>
        <span className={`${SAMPLE_CORNER_CLASS} ${closeLook}`}>
          <CloseIcon className="size-3.5" />
        </span>
      </span>
    </span>
  )
}

/** The states of the toast, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'success',
    name: 'Success',
    description:
      'A green outline, green words and a check in the corner badge: the meaning shows from the border before the words are read.',
    sample: (
      <SampleToast caption="Closes by itself in 6 seconds" kind="success" />
    ),
  },
  {
    id: 'error',
    name: 'Failure',
    description:
      'A rose outline and a cross in the badge. It goes into an assertive live region, so that a screen reader says it at once.',
    sample: (
      <SampleToast caption="Closes by itself in 6 seconds" kind="error" />
    ),
  },
  {
    id: 'warning',
    name: 'Warning',
    description:
      'An amber outline and an exclamation in the badge. It reports a result with a caution, in the polite live region.',
    sample: (
      <SampleToast caption="Closes by itself in 6 seconds" kind="warning" />
    ),
  },
  {
    id: 'paused',
    name: 'Timer paused',
    description:
      'While the pointer is over the toast or the focus is inside it, the time waits, and the small line says so. It goes on from where it stopped.',
    sample: <SampleToast caption="Timer paused" kind="success" />,
  },
  {
    id: 'held',
    name: 'Held',
    description:
      'With the box ticked a message has no timer and stays until it is closed, for a reader who needs longer than six seconds.',
    sample: <SampleToast caption="Stays until you close it" kind="success" />,
  },
  {
    id: 'close-hover',
    name: 'Close hover',
    description: 'The cross takes a darker ground under the pointer.',
    sample: (
      <SampleToast
        caption="Closes by itself in 6 seconds"
        closeLook="bg-black/10"
        kind="success"
      />
    ),
  },
  {
    id: 'close-focus',
    name: 'Close focus',
    description:
      'A dark ring stands off the cross for the keyboard, and the toast is held while the focus is on it.',
    sample: (
      <SampleToast
        caption="Timer paused"
        closeLook="outline-2 outline-offset-2 outline-neutral-900"
        kind="success"
      />
    ),
  },
]

/**
 * The key of the outlined toast's states: the three outcomes, the timer paused and held, and the close control in hover
 * and focus, each pinned and named.
 *
 * The outlined toast specimen draws it under its page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <OutlinedKey />
 * ```
 */
export function OutlinedKey(): ReactElement {
  return (
    <StateKeyList
      intro="Save name above raises the real toast. Each look of it is held still here and named."
      layout="samples-above"
      states={NAMED_STATES}
    />
  )
}
