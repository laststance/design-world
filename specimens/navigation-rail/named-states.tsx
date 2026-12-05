import type { ReactElement } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import { PINNED_FOCUS_CLASS, PINNED_INDICATOR_CLASS } from './class-names.ts'
import { destinationOf } from './rail-model.ts'
import type { Destination } from './rail-model.ts'
import { RailItemFace } from './rail-parts.tsx'

/** The destinations the samples draw, taken from the rail's own list so that a sample never invents a label. */
const INBOX = destinationOf('inbox')
const FILES = destinationOf('files')
const REPORTS = destinationOf('reports')

/** What {@link Sample} draws. */
interface SampleProps {
  /** The destination the sample is of. */
  readonly destination: Destination
  /** The pinned look of the indicator: a key of {@link PINNED_INDICATOR_CLASS}. */
  readonly pinned: keyof typeof PINNED_INDICATOR_CLASS
  /** Whether the sample is of the expanded rail's item. */
  readonly isExpanded?: boolean
  /** Whether the sample holds the keyboard focus ring. */
  readonly hasFocus?: boolean
  /** Whether the sample is dimmed like an item that is off. */
  readonly isDisabled?: boolean
}

/**
 * An item of the rail pinned in one state: the same face as the real item, with the state held on by plain classes
 * instead of by the pointer, the keyboard or the destination. It stands on the rail's own surface.
 *
 * @param props - The destination, the pinned look and the form.
 * @returns The sample.
 */
function Sample({
  destination,
  pinned,
  isExpanded = false,
  hasFocus = false,
  isDisabled = false,
}: SampleProps): ReactElement {
  return (
    <span
      className={`inline-flex rounded-lg bg-neutral-900 p-1 text-neutral-100 ${isExpanded ? 'w-36' : 'w-20'} ${isDisabled ? 'opacity-50' : ''}`}
    >
      <span className={`${hasFocus ? PINNED_FOCUS_CLASS : ''} w-full`}>
        <RailItemFace
          destination={destination}
          indicatorClass={PINNED_INDICATOR_CLASS[pinned]}
          isExpanded={isExpanded}
          isSelected={pinned === 'selected'}
        />
      </span>
    </span>
  )
}

/**
 * The states of the rail, named. The rail above shows each of them as it is used; the key under it holds each still
 * beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'An icon with its label under it and no mark behind it: a destination that is not the current one.',
    sample: <Sample destination={FILES} pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the item: a faint pill appears behind the icon. A touch screen has no hover.',
    sample: <Sample destination={FILES} pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the item: a white outline stands off the whole item. Enter or Space chooses it.',
    sample: <Sample destination={FILES} hasFocus pinned="rest" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the item: the pill behind the icon is at its lightest until it is let go.',
    sample: <Sample destination={FILES} pinned="press" />,
  },
  {
    id: 'selected',
    name: 'Selected',
    description:
      'The current destination has a solid pill behind its icon and a bold label, so that it is marked by more than colour. It says aria-current="page".',
    sample: <Sample destination={FILES} pinned="selected" />,
  },
  {
    id: 'badge-count',
    name: 'Badge with a count',
    description:
      'A small number on the icon says how much is new. The item also carries the same fact in hidden words, "3 new".',
    sample: <Sample destination={INBOX} pinned="rest" />,
  },
  {
    id: 'badge-dot',
    name: 'Badge with a dot',
    description:
      'A dot says that something is new and gives no count. Its hidden words are "New activity".',
    sample: <Sample destination={FILES} pinned="rest" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'A destination that cannot be chosen is dim and says aria-disabled. It still takes the focus, and pressing it says why it is off.',
    sample: <Sample destination={REPORTS} isDisabled pinned="rest" />,
  },
  {
    id: 'collapsed',
    name: 'Collapsed rail',
    description:
      'The rail at 80 px: labels under the icons, the indicator a pill behind the icon alone.',
    sample: <Sample destination={INBOX} pinned="selected" />,
  },
  {
    id: 'expanded',
    name: 'Expanded rail',
    description:
      'The rail at 224 px: labels beside the icons, the indicator the whole row. In a narrow window it lies over the pane.',
    sample: <Sample destination={INBOX} isExpanded pinned="selected" />,
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'Every item is 80 px wide and at least 56 px tall, so a finger lands on the item and not beside it.',
    sample: (
      <span className="grid h-16 w-20 place-items-center rounded-lg border border-dashed border-white/40 text-xs text-neutral-300">
        80 × 64
      </span>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the rail, held still and named. Use the rail above to see each one as it happens.'
