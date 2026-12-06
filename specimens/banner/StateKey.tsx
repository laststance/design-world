import type { ReactElement } from 'react'

import { CloseIcon } from '../shared/overlay-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CLOSE_CLASS,
  SAMPLE_DARK_RING_CLASS,
  SAMPLE_LINK_CLASS,
  SAMPLE_LINKS_CLASS,
  SAMPLE_SLOT_CLASS,
  SAMPLE_STRIP_CLASS,
} from './legal-strip-class-names.ts'

/** What {@link SampleStrip} draws. */
interface SampleStripProps {
  /** The classes that hold the first link in a state; none for a strip at rest. */
  readonly linkLook?: string
  /** The classes that hold the close control in a state; none for a strip at rest. */
  readonly closeLook?: string
}

/**
 * A small picture of the strip held in one state, for the key: a line of words, three links and the close control. It
 * is a picture, so nothing in it takes focus.
 *
 * @param props - The look of the first link and of the close control.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleStrip closeLook="bg-black/10" />
 * ```
 */
function SampleStrip({
  linkLook = '',
  closeLook = '',
}: SampleStripProps): ReactElement {
  return (
    <span className={SAMPLE_STRIP_CLASS}>
      <span className="flex items-start gap-2">
        <span>Terms apply. Check answers before you rely on them.</span>
        <span className={`${SAMPLE_CLOSE_CLASS} ${closeLook}`}>
          <CloseIcon className="size-3.5" />
        </span>
      </span>
      <span className={SAMPLE_LINKS_CLASS}>
        <span className={`${SAMPLE_LINK_CLASS} ${linkLook}`}>Terms</span>
        <span className={SAMPLE_LINK_CLASS}>Privacy</span>
        <span className={SAMPLE_LINK_CLASS}>Choices</span>
      </span>
    </span>
  )
}

/** The states of the strip, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'shown',
    name: 'Shown',
    description:
      'A tinted band above the page: the sentence, a row of links of its own and a close control at the end of the first line.',
    sample: <SampleStrip />,
  },
  {
    id: 'link-focus',
    name: 'Link focus',
    description:
      'A dark ring stands off the link for the keyboard, since the band is light and a white ring would vanish on it.',
    sample: <SampleStrip linkLook={SAMPLE_DARK_RING_CLASS} />,
  },
  {
    id: 'close-hover',
    name: 'Close hover',
    description: 'The close control takes a darker ground under the pointer.',
    sample: <SampleStrip closeLook="bg-black/10" />,
  },
  {
    id: 'close-focus',
    name: 'Close focus',
    description: 'The same dark ring stands off the close control.',
    sample: <SampleStrip closeLook={SAMPLE_DARK_RING_CLASS} />,
  },
  {
    id: 'close-press',
    name: 'Close press',
    description: 'The close control darkens while it is held down.',
    sample: <SampleStrip closeLook="bg-black/10 brightness-[.82]" />,
  },
  {
    id: 'remembered',
    name: 'Closed and remembered',
    description:
      'A dashed slot of the same height stands where the strip was, so nothing below it moves. It says the choice is kept and offers the way back.',
    sample: (
      <span className={SAMPLE_SLOT_CLASS}>
        Strip closed. Kept for next visits.
      </span>
    ),
  },
]

/**
 * The key of the legal strip's states: shown, its link and close control in focus, hover and press, and closed and
 * remembered, each pinned and named.
 *
 * The legal strip specimen draws it under its page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="The strip above is the real one. Each look of it is held still here and named. At a narrow width the sentence and the links wrap onto more lines."
      states={NAMED_STATES}
    />
  )
}
