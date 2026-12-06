import type { ReactElement } from 'react'

import { CloseIcon } from '../shared/overlay-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { Cup } from './Cup.tsx'
import {
  SAMPLE_ACTION_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_CLOSE_CLASS,
} from './promo-class-names.ts'
import { SAMPLE_HOST_CLASS } from './toast-class-names.ts'

/** What {@link SampleCard} draws. */
interface SampleCardProps {
  /** The classes that hold the call to action in a state; none at rest. */
  readonly actionLook?: string
  /** The classes that hold the close disc in a state; none at rest. */
  readonly closeLook?: string
}

/**
 * A small promo card held in one state, for the key. It is a picture, so nothing in it takes focus.
 *
 * @param props - The look of the call to action and of the close disc.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleCard closeLook="bg-neutral-700" />
 * ```
 */
function SampleCard({
  actionLook = '',
  closeLook = '',
}: SampleCardProps): ReactElement {
  return (
    <span className={SAMPLE_HOST_CLASS}>
      <span className={SAMPLE_CARD_CLASS}>
        <span className="flex items-center gap-2">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-violet-100">
            <Cup />
          </span>
          <span>
            Try the Team plan free{' '}
            <span className="font-bold text-violet-700">
              for up to 14 days!
            </span>
          </span>
        </span>
        <span className={`${SAMPLE_ACTION_CLASS} ${actionLook}`}>
          Start the free trial
        </span>
        <span className={`${SAMPLE_CLOSE_CLASS} ${closeLook}`}>
          <CloseIcon className="size-3" />
        </span>
      </span>
    </span>
  )
}

/** The states of the card, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'shown',
    name: 'Shown',
    description:
      'A picture, one sentence with one phrase in violet, one call to action that fills the card, and the close disc outside the content, on the corner.',
    sample: <SampleCard />,
  },
  {
    id: 'action-hover',
    name: 'Button hover',
    description:
      'The gradient of the call to action lightens under the pointer.',
    sample: <SampleCard actionLook="brightness-110" />,
  },
  {
    id: 'action-focus',
    name: 'Button focus',
    description:
      'A violet ring stands off the button for the keyboard: violet shows both on the white card and on the dark page.',
    sample: (
      <SampleCard actionLook="outline-2 outline-offset-2 outline-violet-500" />
    ),
  },
  {
    id: 'action-press',
    name: 'Button press',
    description: 'The button darkens while it is held down.',
    sample: <SampleCard actionLook="brightness-[.82]" />,
  },
  {
    id: 'close-hover',
    name: 'Close hover',
    description:
      'The disc lightens under the pointer. Its target is 44 px across although the disc is 28.',
    sample: <SampleCard closeLook="bg-neutral-700" />,
  },
  {
    id: 'dismissed',
    name: 'Dismissed and remembered',
    description:
      'The card is gone and stays away on later visits. The page says so and offers the way back; focus went to the page heading.',
    sample: (
      <span className="block w-full rounded-md border border-dashed border-white/20 p-2 text-xs text-neutral-200">
        The card is closed, and it stays away on later visits.
      </span>
    ),
  },
]

/**
 * The key of the promo card's states: shown, the call to action in hover, focus and press, the close disc in hover, and
 * the dismissed card, each pinned and named.
 *
 * The promo card specimen draws it under its page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <PromoKey />
 * ```
 */
export function PromoKey(): ReactElement {
  return (
    <StateKeyList
      intro="The card at the foot of the page is the real one. Each look of it is held still here and named."
      states={NAMED_STATES}
    />
  )
}
