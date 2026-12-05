import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { ArrowUpIcon } from './BackToTopButton.tsx'
import {
  BUTTON_BASE_CLASS,
  NOTHING_THERE_CLASS,
  PINNED_BUTTON_CLASS,
} from './class-names.ts'

/**
 * The button held still in one look, for the state key: the same size, shape and arrow as the real one, a plain `span`
 * so that nothing in the sample takes focus.
 *
 * @param props - Which pinned look.
 * @returns The sample.
 */
function SampleButton({
  look,
}: {
  readonly look: keyof typeof PINNED_BUTTON_CLASS
}): ReactElement {
  return (
    <span className={`${BUTTON_BASE_CLASS} ${PINNED_BUTTON_CLASS[look]}`}>
      <ArrowUpIcon />
    </span>
  )
}

/** The states of the button, named. Each sample is held still beside its name. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'hidden',
    name: 'Hidden',
    description:
      'Near the top of the article the button is not on the page at all, so Tab skips the place where it will be.',
    sample: <span className={NOTHING_THERE_CLASS}>none</span>,
  },
  {
    id: 'shown',
    name: 'Shown',
    description:
      'After one screen of scrolling (the height of the box) the button appears in the bottom right corner and stays there while the article scrolls under it.',
    sample: <SampleButton look="shown" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the button: its fill goes from off-white to white.',
    sample: <SampleButton look="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on the button: a white outline stands off its edge.',
    sample: <SampleButton look="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the button: its fill turns grey.',
    sample: <SampleButton look="press" />,
  },
  {
    id: 'after-press',
    name: 'After a press',
    description:
      'Focus has moved to the article title, the box is back at its top, and the button is gone again. For a reader who asked for reduced motion the jump is instant; otherwise it is smooth.',
    sample: <span className={NOTHING_THERE_CLASS}>none</span>,
  },
]

/**
 * The key of the button's states: each state held still beside its name and a sentence. The article above it is the
 * real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised.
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
      intro="Every state of the button, held still and named. Scroll the article above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
