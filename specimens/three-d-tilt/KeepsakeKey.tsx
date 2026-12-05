import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  KEEPSAKE_FIELD_CLASS,
  KEEPSAKE_MINI_PLATE_CLASS,
  KEEPSAKE_MINI_SHADOW_CLASS,
  KEEPSAKE_MINI_STAGE_CLASS,
  KEEPSAKE_PINNED_FOCUS_CLASS,
  KEEPSAKE_PINNED_INVALID_CLASS,
} from './keepsake-class-names.ts'
import { shadowTransform } from './keepsake-model.ts'
import { FLAT, cardTransform } from './tilt-model.ts'
import type { Tilt } from './tilt-model.ts'

/** How far the viewer is from a small plate, in pixels: the plate is a fifth the size, so the eye is nearer too. */
const MINI_PERSPECTIVE_PX = 220

/** The pose of the picture of a card that a pointer at its upper right is leaning. */
const LEANING_POSE: Tilt = { rotateX: 6, rotateY: 8 }

/** The pose of the picture of a card on its way back to flat. */
const SETTLING_POSE: Tilt = { rotateX: 2, rotateY: 3 }

/** What {@link MiniPlate} draws. */
interface MiniPlateProps {
  /** The id the picture carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The pose the plate is held in. */
  readonly tilt: Tilt
  /** The words under the picture. */
  readonly caption: string
}

/**
 * A small plate held in one pose with its shadow under it, and a line of words: the picture that teaches what the lean
 * and the shadow look like without any motion.
 *
 * The key draws one for each pose.
 *
 * @param props - The picture's id, the pose and the caption.
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <MiniPlate caption="Flat" id="rest" tilt={{ rotateX: 0, rotateY: 0 }} />
 * ```
 */
function MiniPlate({ id, tilt, caption }: MiniPlateProps): ReactElement {
  return (
    <span className="block" data-sample={id}>
      <span
        className={KEEPSAKE_MINI_STAGE_CLASS}
        style={{ perspective: `${String(MINI_PERSPECTIVE_PX)}px` }}
      >
        <span
          className={KEEPSAKE_MINI_SHADOW_CLASS}
          style={{ transform: shadowTransform(tilt) }}
        />
        <span
          className={KEEPSAKE_MINI_PLATE_CLASS}
          style={{ transform: cardTransform(tilt) }}
        />
      </span>
      <span className="mt-1 block text-xs text-neutral-300">{caption}</span>
    </span>
  )
}

/** The states of the keepsake card and its form, named. The card above is the real thing; here each is held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'Nothing is on the card. It lies flat and its shadow lies straight below it.',
    sample: <MiniPlate caption="Shadow below" id="rest" tilt={FLAT} />,
  },
  {
    id: 'leaning',
    name: 'Leaning',
    description:
      'A pointer is on the card, or a finger is dragging it. The plate leans toward it as one piece and its shadow slides the other way.',
    sample: (
      <MiniPlate
        caption="Shadow slides left"
        id="leaning"
        tilt={LEANING_POSE}
      />
    ),
  },
  {
    id: 'settling',
    name: 'Settling flat',
    description:
      'The pointer left or the finger lifted. The plate and its shadow ease back to flat over half a second.',
    sample: (
      <MiniPlate caption="Half a second" id="settling" tilt={SETTLING_POSE} />
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'The reader asked their system for less motion. The card and its shadow stay flat, whatever the pointer does.',
    sample: <MiniPlate caption="Never leans" id="reduced-motion" tilt={FLAT} />,
  },
  {
    id: 'field-focus',
    name: 'Name field, focus',
    description:
      'The keyboard is in the name field: a white outline stands off it. The card beside it does not move.',
    sample: (
      <span
        className={`${KEEPSAKE_FIELD_CLASS} ${KEEPSAKE_PINNED_FOCUS_CLASS} flex items-center`}
      >
        Ines
      </span>
    ),
  },
  {
    id: 'field-invalid',
    name: 'Name field, refused',
    description:
      'A reply with no name is refused: the field turns red, takes the focus, and the sentence under the button says what to add.',
    sample: (
      <span
        className={`${KEEPSAKE_FIELD_CLASS} ${KEEPSAKE_PINNED_INVALID_CLASS} flex items-center text-neutral-400`}
      >
        Your name
      </span>
    ),
  },
]

/**
 * The key of the keepsake card's states: a list with a held picture of each state beside its name and a sentence. The
 * card above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a move of the pointer re-renders the page on its own and
 * leaves the key alone. The specimen draws it under the card and the form.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <KeepsakeKey />
 * ```
 */
export const KeepsakeKey = memo(function KeepsakeKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the card and its form, held still and named. Move over the card above, drag it, or press its arrow keys to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
