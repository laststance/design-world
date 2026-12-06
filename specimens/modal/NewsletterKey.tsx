import type { ReactElement } from 'react'

import { ErrorIcon } from '../shared/form-icons.tsx'
import {
  PINNED_CLOSE_ON_DARK_CLASS,
  SAMPLE_CLOSE_SHAPE_CLASS,
} from '../shared/overlay-class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_BUTTON_BRIGHT_CLASS,
  SAMPLE_BUTTON_DIM_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_FIELD_CLASS,
  SAMPLE_FIELD_WRONG_CLASS,
} from './newsletter-class-names.ts'

/** What {@link SampleCard} draws. */
interface SampleCardProps {
  /** The words in the field. */
  readonly typed: string
  /** Whether the field is marked wrong. */
  readonly isWrong?: boolean
  /** Whether the button is bright. */
  readonly isReady?: boolean
  /** The line under the form. */
  readonly hint: string
}

/**
 * A small frosted card held in one state, for the key: the field, the button and the line under them. It is a picture,
 * so nothing in it takes focus.
 *
 * @param props - What the field holds, whether it is wrong, whether the button is bright and the hint.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleCard hint="The button lights once the field holds a whole address." typed="" />
 * ```
 */
function SampleCard({
  typed,
  isWrong = false,
  isReady = false,
  hint,
}: SampleCardProps): ReactElement {
  return (
    <span className={SAMPLE_CARD_CLASS}>
      <span
        className={`${SAMPLE_FIELD_CLASS} ${isWrong ? SAMPLE_FIELD_WRONG_CLASS : ''}`}
      >
        {typed}
      </span>
      <span
        className={
          isReady ? SAMPLE_BUTTON_BRIGHT_CLASS : SAMPLE_BUTTON_DIM_CLASS
        }
      >
        Subscribe
      </span>
      <span className="flex items-start gap-1">
        {isWrong ? <ErrorIcon className="mt-0.5 size-3 shrink-0" /> : null}
        {hint}
      </span>
    </span>
  )
}

/** The states of the dialog, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Field empty',
    description:
      'The button is dashed, without a ground and dimmed, and the line under the field says what lights it.',
    sample: (
      <SampleCard
        hint="The button lights once the field holds a whole address."
        typed="Your email address"
      />
    ),
  },
  {
    id: 'typing',
    name: 'Typing',
    description:
      'An address that is not whole yet is not called wrong while it is being typed: the line only says what is missing.',
    sample: (
      <SampleCard
        hint="Keep going: an address has a name, an @ and a domain."
        typed="reader@"
      />
    ),
  },
  {
    id: 'invalid',
    name: 'Not a whole address',
    description:
      'After a press on the dim button, or on leaving the field, the edge turns dashed and rose, a cross stands before the line and its words say why.',
    sample: (
      <SampleCard
        hint="That is not a whole address yet. It needs a name, an @ and a domain."
        isWrong
        typed="reader@mail"
      />
    ),
  },
  {
    id: 'valid',
    name: 'Whole address',
    description:
      'The button takes its light ground and dark words, and the line says the address looks whole.',
    sample: (
      <SampleCard
        hint="That looks like a whole address."
        isReady
        typed="An address, typed in full"
      />
    ),
  },
  {
    id: 'submitted',
    name: 'Sent',
    description:
      'The heading says the reader is on the list, the form goes, and Done takes the focus. Closing leaves a line on the page behind.',
    sample: (
      <span className={SAMPLE_CARD_CLASS}>
        <span className="font-semibold">You are on the list</span>
        <span className={SAMPLE_BUTTON_BRIGHT_CLASS}>Done</span>
      </span>
    ),
  },
  {
    id: 'close-hover',
    name: 'Close hover',
    description:
      'The close control stands at the top-left corner, as in a desktop window, and takes a lighter ground under the pointer.',
    sample: (
      <span
        className={`${SAMPLE_CLOSE_SHAPE_CLASS} bg-white/10 ${PINNED_CLOSE_ON_DARK_CLASS.hover}`}
      >
        <CloseIcon className="size-4" />
      </span>
    ),
  },
  {
    id: 'close-focus',
    name: 'Close focus',
    description: 'A white ring stands off the close control for the keyboard.',
    sample: (
      <span
        className={`${SAMPLE_CLOSE_SHAPE_CLASS} bg-white/10 ${PINNED_CLOSE_ON_DARK_CLASS.focus}`}
      >
        <CloseIcon className="size-4" />
      </span>
    ),
  },
]

/**
 * The key of the newsletter dialog's states: the field empty, being typed, wrong and whole, the dialog after the
 * address is sent, and the close control in hover and focus, each pinned and named.
 *
 * The frosted newsletter specimen draws it under its page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <NewsletterKey />
 * ```
 */
export function NewsletterKey(): ReactElement {
  return (
    <StateKeyList
      intro="The dialog is the real thing. Each look of its field and button is held still here and named. Where a browser cannot blur what is behind, the card keeps a solid ground."
      states={NAMED_STATES}
    />
  )
}
