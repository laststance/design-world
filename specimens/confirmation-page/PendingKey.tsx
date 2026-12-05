import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_BUTTON_CLASS,
  SAMPLE_BUTTON_CLASS,
  STILL_RING_CLASS,
} from './pending-class-names.ts'
import { RECEIPT_WORDS } from './receipt-model.ts'

/**
 * One pinned sample of the card's button: a span in the look of a state, never a control, so that Tab cannot land on a
 * picture that already looks pressed or focused.
 *
 * @param props - The look to hold, the words on it, and whether it carries the ring that stands still.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleButton look={PINNED_BUTTON_CLASS.ready} words="Open your receipt" />
 * ```
 */
function SampleButton({
  look,
  words,
  hasRing = false,
}: {
  readonly look: string
  readonly words: string
  readonly hasRing?: boolean
}): ReactElement {
  return (
    <span className={`${SAMPLE_BUTTON_CLASS} ${look}`}>
      {/* The ring is drawn only on the samples that wait */}
      {hasRing ? (
        <span aria-hidden="true" className={STILL_RING_CLASS} />
      ) : null}
      {words}
    </span>
  )
}

/** The states of the card's button, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'pending',
    name: 'Pending',
    description:
      'The button is dimmed, a ring turns and its words say what is running. A press does nothing.',
    sample: (
      <SampleButton
        hasRing
        look={PINNED_BUTTON_CLASS.pending}
        words={RECEIPT_WORDS.pending.button}
      />
    ),
  },
  {
    id: 'pending-focus',
    name: 'Focus while pending',
    description:
      'The dimmed button still takes the keyboard, so a screen reader finds it and hears that it is busy.',
    sample: (
      <SampleButton
        hasRing
        look={PINNED_BUTTON_CLASS.focus}
        words={RECEIPT_WORDS.pending.button}
      />
    ),
  },
  {
    id: 'ready',
    name: 'Ready',
    description:
      'The wait is over: the button is bright, its words name the next step and the line under it says so.',
    sample: (
      <SampleButton
        look={PINNED_BUTTON_CLASS.ready}
        words={RECEIPT_WORDS.ready.button}
      />
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'Only a ready button answers a pointer, with a lighter ground. A pending one does not.',
    sample: (
      <SampleButton
        look={PINNED_BUTTON_CLASS.hover}
        words={RECEIPT_WORDS.ready.button}
      />
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'The ready button darkens and its words give a little while it is held down.',
    sample: (
      <SampleButton
        look={PINNED_BUTTON_CLASS.press}
        words={RECEIPT_WORDS.ready.button}
      />
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'The ring stands still and the words carry the wait. Nothing about the state depends on the turning.',
    sample: (
      <SampleButton
        hasRing
        look={PINNED_BUTTON_CLASS.pending}
        words={RECEIPT_WORDS.pending.button}
      />
    ),
  },
]

/**
 * The key of the receipt specimen's states: the button's six looks, each held still and named.
 *
 * The receipt specimen draws it under the live card.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <PendingKey />
 * ```
 */
export function PendingKey(): ReactElement {
  return (
    <StateKeyList
      intro="The card above is the real thing, and its wait ends by itself after six seconds. Each look of its button is held still here and named."
      states={NAMED_STATES}
    />
  )
}
