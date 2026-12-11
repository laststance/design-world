import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_LABEL_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  FIXED_LINE_CLASS,
  HINT_LINE_CLASS,
  PAGE_LINE_CLASS,
  PINNED_BOX_CLASS,
  SAMPLE_BOX_CLASS,
  SAMPLE_BUBBLE_CLASS,
  SAMPLE_BUBBLE_MARK_CLASS,
  SAMPLE_BUBBLE_POINT_CLASS,
  SAMPLE_CLASS,
} from './bubble-class-names.ts'
import { InfoIcon, TickIcon } from './bubble-icons.tsx'
import { HINT_WORDS } from './bubble-model.ts'

/** What {@link BoxSample} draws. */
interface BoxSampleProps {
  /** What the box holds. */
  readonly value: string
  /** The look of the box: at rest, with the keyboard's ring, or with the rose edge. */
  readonly look: keyof typeof PINNED_BOX_CLASS
  /** What stands under the box. */
  readonly children?: ReactElement
}

/**
 * A box pinned in one look, with its label and what stands under it. It holds no control, so it takes no focus; the page
 * hides it from assistive technology.
 *
 * The state key below calls it once for each state.
 *
 * @param props - The value, the look and what stands under the box.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <BoxSample look="rest" value="alder@example.com" />
 * ```
 */
function BoxSample({ value, look, children }: BoxSampleProps): ReactElement {
  return (
    <div className={SAMPLE_CLASS}>
      <span className={FIELD_LABEL_CLASS}>Email address</span>
      <div className={`${SAMPLE_BOX_CLASS} ${PINNED_BOX_CLASS[look]}`}>
        {value}
      </div>
      {children}
    </div>
  )
}

/**
 * The hint under the box, as the live card draws it while nothing is wrong with the address.
 *
 * @returns The hint line.
 *
 * @example
 * ```tsx
 * <HintLine />
 * ```
 */
function HintLine(): ReactElement {
  return (
    <p className={HINT_LINE_CLASS}>
      <InfoIcon className={ERROR_ICON_CLASS} />
      <span>{HINT_WORDS}</span>
    </p>
  )
}

/**
 * The bubble the browser draws, pinned as a picture. The browser's own bubble is not part of the page, so no recording
 * of the page can show it: this drawing stands for it, in the browser's white with a warning mark, pointing at the box.
 *
 * @returns The drawn bubble.
 *
 * @example
 * ```tsx
 * <DrawnBubble />
 * ```
 */
function DrawnBubble(): ReactElement {
  return (
    <div className={SAMPLE_BUBBLE_CLASS}>
      <span aria-hidden="true" className={SAMPLE_BUBBLE_POINT_CLASS} />
      <span aria-hidden="true" className={SAMPLE_BUBBLE_MARK_CLASS}>
        <span className="absolute left-1/2 top-1 h-2 w-0.5 -translate-x-1/2 rounded bg-white" />
        <span className="absolute bottom-1 left-1/2 size-0.5 -translate-x-1/2 rounded-full bg-white" />
      </span>
      <span>Include an @ in the address. "alder.brindle" has none.</span>
    </div>
  )
}

/**
 * The states of the browser validation, named. The card above shows each of them as it is used; the key under it holds
 * each pinned beside its name and a sentence.
 */
export const BUBBLE_STATES: readonly NamedState[] = [
  {
    id: 'valid',
    name: 'Valid',
    description:
      'An address of the right shape: the browser says nothing and the form is sent. The page styles no state of its own.',
    sample: (
      <BoxSample look="rest" value="alder@example.com">
        <HintLine />
      </BoxSample>
    ),
  },
  {
    id: 'bubble',
    name: "Invalid on send: the browser's bubble",
    description:
      'The browser refuses the send, moves the focus to the box and draws its own bubble, in its own words, anchored to the box. It goes after a few seconds. A recording of the page cannot show it, so it is drawn here.',
    sample: (
      <BoxSample look="focus" value="alder.brindle">
        <DrawnBubble />
      </BoxSample>
    ),
  },
  {
    id: 'page-line',
    name: "The page's own line",
    description:
      "The box takes the rose edge from the browser's own invalid state, and a line under it says the same in the page's words, with an icon, tied to the box. It stays when the bubble is gone.",
    sample: (
      <BoxSample look="invalid" value="alder.brindle">
        <p className={PAGE_LINE_CLASS}>
          <ErrorIcon className={ERROR_ICON_CLASS} />
          <span>Include an @ in the address. "alder.brindle" has none.</span>
        </p>
      </BoxSample>
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'A white ring stands off the box for the keyboard. After a refused send the browser puts the focus here by itself.',
    sample: (
      <BoxSample look="focus" value="alder.brindle">
        <HintLine />
      </BoxSample>
    ),
  },
  {
    id: 'fixed',
    name: 'Fixed',
    description:
      'Once the value is valid the edge and the line go, and a green line with a tick says it is fixed. A second send then goes through.',
    sample: (
      <BoxSample look="rest" value="alder@example.com">
        <p className={FIXED_LINE_CLASS}>
          <TickIcon className={ERROR_ICON_CLASS} />
          <span>Fixed: the address looks right.</span>
        </p>
      </BoxSample>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const BUBBLE_STATES_INTRO =
  'Every state of the form, held still and named. Use the card above to see each one as it happens.'
