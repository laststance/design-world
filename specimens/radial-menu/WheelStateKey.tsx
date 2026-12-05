import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_ITEM_CLASS,
  SAMPLE_CENTRE_CLASS,
  SAMPLE_FRAME_CLASS,
  SAMPLE_HUB_CLASS,
  SAMPLE_ITEM_CLASS,
  SAMPLE_ORIGIN_CLASS,
  SAMPLE_PIP_CLASS,
  SAMPLE_SCALE,
  SAMPLE_STATUS_CLASS,
} from './wheel-class-names.ts'
import { itemsOf, positionOf } from './wheel-model.ts'
import type { WheelArc } from './wheel-model.ts'

/**
 * A small window with the wheel open on one arc, for the state key: the items stand where the live wheel puts them, drawn
 * smaller and with no words. It is a picture, so it holds no control.
 *
 * @param props - The arc.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <ArcSample arc="half" />
 * ```
 */
function ArcSample({ arc }: { readonly arc: WheelArc }): ReactElement {
  return (
    <div className={SAMPLE_FRAME_CLASS} data-sample={`open-${arc}`}>
      <div className={SAMPLE_ORIGIN_CLASS[arc]}>
        <span className={SAMPLE_HUB_CLASS} />
        {itemsOf(arc).map((item, index) => {
          const place = positionOf(arc, index)
          return (
            <span
              className={SAMPLE_PIP_CLASS}
              key={item.id}
              style={{
                // Whole pixels keep a place the same on every machine
                translate: `${String(Math.round(place.x * SAMPLE_SCALE))}px ${String(Math.round(place.y * SAMPLE_SCALE))}px`,
              }}
            />
          )
        })}
      </div>
    </div>
  )
}

/**
 * One item of the wheel at its own size, held in a look by plain classes, for the state key.
 *
 * @param props - The look to hold: a key of {@link PINNED_ITEM_CLASS}.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <ItemSample look="hover" />
 * ```
 */
function ItemSample({
  look,
}: {
  readonly look: keyof typeof PINNED_ITEM_CLASS
}): ReactElement {
  return (
    <div className={SAMPLE_FRAME_CLASS} data-sample={look}>
      <span className={`${SAMPLE_ITEM_CLASS} ${PINNED_ITEM_CLASS[look]}`}>
        Brush
      </span>
    </div>
  )
}

/** The states of the wheel that a reader reaches only by acting, each held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'One round Tools button with nothing round it, and the status line says closed.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS} data-sample="closed">
        <span className={SAMPLE_CENTRE_CLASS}>Tools</span>
      </div>
    ),
  },
  {
    id: 'open-full',
    name: 'Open, full circle',
    description:
      'Six items stand round the button, the first at the top, and focus goes to it.',
    sample: <ArcSample arc="full" />,
  },
  {
    id: 'open-half',
    name: 'Open, half circle',
    description:
      'Four items stand on the upper half, from the left edge to the right edge.',
    sample: <ArcSample arc="half" />,
  },
  {
    id: 'open-quarter',
    name: 'Open, quarter circle',
    description:
      'Three items stand on the upper right quarter, from the top to the right.',
    sample: <ArcSample arc="quarter" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over an item: its border and its ground turn lighter. A touch screen has no hover.',
    sample: <ItemSample look="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keys are on an item: a white outline stands off it, and the Arrow keys go round the circle.',
    sample: <ItemSample look="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'An item under a finger or a pressed mouse button turns darker than it is at rest.',
    sample: <ItemSample look="press" />,
  },
  {
    id: 'chosen',
    name: 'Chosen',
    description:
      'Choosing an item closes the wheel, gives focus back to Tools and names the choice in the status line.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS} data-sample="chosen">
        <div className={SAMPLE_STATUS_CLASS}>
          <p>Menu: closed</p>
          <p>Chose Brush.</p>
        </div>
      </div>
    ),
  },
]

/**
 * The key under the wheel: every look of it, held still and named.
 *
 * Drawn by {@link Wheel}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <WheelStateKey />
 * ```
 */
export function WheelStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the wheel, held still and named. Make each one happen with the Tools button and the Arc row above."
      states={NAMED_STATES}
    />
  )
}
