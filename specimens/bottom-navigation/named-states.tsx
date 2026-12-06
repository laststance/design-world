import type { ReactElement } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import { DESTINATIONS } from './bar-model.ts'
import { BarItemFace } from './BarItem.tsx'
import {
  ITEM_BASE_CLASS,
  ITEM_CURRENT_CLASS,
  ITEM_REST_CLASS,
  PINNED_ITEM_CLASS,
  PINNED_PILL_CLASS,
  SAMPLE_SURFACE_CLASS,
} from './class-names.ts'

/** The look a sample holds: a key of {@link PINNED_ITEM_CLASS}. */
type Pin = keyof typeof PINNED_ITEM_CLASS

/** What {@link Sample} draws. */
interface SampleProps {
  /** The state the sample holds on by plain classes. */
  readonly pin: Pin
}

/**
 * An item of the bar pinned in one state: the same face as the real item, with the state held on by classes instead of
 * by the pointer, the keyboard or the page's current mark. It is a picture and no link, so that nothing in the key
 * takes the focus.
 *
 * @param props - The pinned state.
 * @returns The sample, on the bar's own surface.
 */
function Sample({ pin }: SampleProps): ReactElement {
  const isCurrent = pin === 'current'
  return (
    <span className={SAMPLE_SURFACE_CLASS}>
      <span
        className={`${ITEM_BASE_CLASS} ${isCurrent ? ITEM_CURRENT_CLASS : ITEM_REST_CLASS} ${PINNED_ITEM_CLASS[pin]}`}
      >
        <BarItemFace
          badge={{ kind: 'none' }}
          destination={DESTINATIONS.tasks}
          isCurrent={isCurrent}
          pillClassName={PINNED_PILL_CLASS[pin]}
        />
      </span>
    </span>
  )
}

/**
 * The two badges of the bar side by side on one surface: a count on Tasks and a dot on Files, as the third bar draws them.
 * It is a picture and no link, so that nothing in the key takes the focus.
 *
 * @returns The sample, on the bar's own surface.
 */
function BadgesSample(): ReactElement {
  return (
    <span className={`${SAMPLE_SURFACE_CLASS} grid-flow-col`}>
      <span className={`${ITEM_BASE_CLASS} ${ITEM_REST_CLASS}`}>
        <BarItemFace
          badge={{ kind: 'count', count: 3 }}
          destination={DESTINATIONS.tasks}
          isCurrent={false}
        />
      </span>
      <span className={`${ITEM_BASE_CLASS} ${ITEM_REST_CLASS}`}>
        <BarItemFace
          badge={{ kind: 'dot' }}
          destination={DESTINATIONS.files}
          isCurrent={false}
        />
      </span>
    </span>
  )
}

/**
 * The states of an item, named. The bars above show each of them as it is used; the key under them holds each one still
 * beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'An icon with its label under it and no fill behind the icon: a place that is not the current one.',
    sample: <Sample pin="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the item: a faint pill appears behind the icon and the label brightens. A touch screen has no hover.',
    sample: <Sample pin="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the item: a blue outline is drawn inside the whole item. Enter chooses it.',
    sample: <Sample pin="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the item: the item is a shade darker until it is let go.',
    sample: <Sample pin="press" />,
  },
  {
    id: 'current',
    name: 'Current',
    description:
      'A solid pill behind the icon and a bold label, so that the current place is marked by more than colour. It says aria-current="page".',
    sample: <Sample pin="current" />,
  },
  {
    id: 'badges',
    name: 'Badges',
    description:
      'A small number on the icon says how much is new, and a dot says that something is new with no count. Their hidden words are "3 new" and "New".',
    sample: <BadgesSample />,
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of an item, held still and named. Use the bars above to see each one as it happens.'
