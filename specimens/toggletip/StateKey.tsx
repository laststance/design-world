import type { ReactElement } from 'react'

import { PINNED_FOCUS_RING_CLASS } from '../shared/overlay-class-names.ts'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_ARROW_CLASS,
  SAMPLE_CLASS,
  SAMPLE_TERM_CLASS,
  SAMPLE_TIP_CLASS,
} from './class-names.ts'

/** What {@link Sample} draws. */
interface SampleProps {
  /** Whether a tip is drawn. */
  readonly hasTip?: boolean
  /** Which side of the term the tip stands on. */
  readonly side?: 'top' | 'bottom'
  /** The tip's left edge, in pixels from the sample's left. */
  readonly tipLeft?: number
  /** The term's left edge, in pixels from the sample's left. */
  readonly termLeft?: number
  /** The classes that hold the term in a state; none at rest. */
  readonly termLook?: string
  /** The words under the picture. */
  readonly caption: string
}

/**
 * A small picture of a term and its tip held in one state, for the key. It is a picture, so nothing in it takes focus.
 *
 * @param props - Whether there is a tip, its side, the places of the tip and the term, the term's look and a caption.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <Sample caption="Closed" hasTip={false} />
 * ```
 */
function Sample({
  hasTip = true,
  side = 'top',
  tipLeft = 4,
  termLeft = 40,
  termLook = '',
  caption,
}: SampleProps): ReactElement {
  const isAbove = side === 'top'
  return (
    <span
      className={`${SAMPLE_CLASS} ${isAbove ? '' : 'flex-col-reverse pt-2 pb-14'}`}
    >
      {hasTip ? (
        <span
          className={`${SAMPLE_TIP_CLASS} ${isAbove ? '' : 'top-auto bottom-2'}`}
          style={{ left: tipLeft }}
        >
          A collision is when the box would cross an edge.
          <span
            className={`${SAMPLE_ARROW_CLASS} ${isAbove ? '' : 'top-[-4px] bottom-auto'}`}
            style={{ left: Math.max(8, termLeft + 20 - tipLeft - 4) }}
          />
        </span>
      ) : null}
      <span
        className={`${SAMPLE_TERM_CLASS} ${termLook}`}
        style={{ marginLeft: termLeft }}
      >
        collision
      </span>
      <span className="text-neutral-400">{caption}</span>
    </span>
  )
}

/** The states of the tip, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'The term is a button inside the sentence with a dotted underline. It says it is closed by aria-expanded, and the live region beside it is empty.',
    sample: <Sample caption="aria-expanded is false" hasTip={false} />,
  },
  {
    id: 'open',
    name: 'Open',
    description:
      'A press opens the tip above the term, centred on it, with an arrow that points down at the term. The tip fades in where motion is welcome and its words are read out.',
    sample: <Sample caption="aria-expanded is true" />,
  },
  {
    id: 'focus',
    name: 'Term focus',
    description:
      'A white ring stands off the term for the keyboard. The focus stays on the term when the tip opens, and Enter or Space opens and closes it.',
    sample: (
      <Sample
        caption="Focus stays on the term"
        hasTip={false}
        termLook={PINNED_FOCUS_RING_CLASS}
      />
    ),
  },
  {
    id: 'edge',
    name: 'Near an edge',
    description:
      'The tip slides along the edge to keep an 8 px gutter, and its arrow keeps pointing at the term, which is no longer in the middle of it.',
    sample: (
      <Sample caption="Tip shifted, arrow follows" termLeft={84} tipLeft={4} />
    ),
  },
  {
    id: 'flipped',
    name: 'No room above',
    description:
      'Where the term is too near the top of the window for a tip above it, the tip stands below the term and the arrow points up.',
    sample: <Sample caption="Tip below, arrow points up" side="bottom" />,
  },
  {
    id: 'closed-by',
    name: 'Closed again',
    description:
      'A second press on the term, Escape and a press anywhere else all close the tip. Opening another term closes this one first.',
    sample: (
      <Sample caption="Second press, Escape or outside press" hasTip={false} />
    ),
  },
  {
    id: 'narrow',
    name: 'Narrow window',
    description:
      'In a window of 342 px the tip is as wide as the window less the two gutters and wraps its words onto more lines.',
    sample: (
      <Sample caption="Tip as wide as the window less gutters" tipLeft={4} />
    ),
  },
]

/**
 * The key of the toggletip's states: closed, open, the term in focus, near an edge, flipped below, closed again and in
 * a narrow window, each pinned and named.
 *
 * The toggletip specimen draws it under its page.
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
      intro="The page above is the real thing. Each look of a term and its tip is held still here and named."
      states={NAMED_STATES}
    />
  )
}
