import { memo } from 'react'
import type { ReactElement } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'
import { PINNED_CONTROL_CLASS } from '../shared/transport-class-names.ts'

import { TILT_FACE_CLASS } from './class-names.ts'
import { MiniCard } from './MiniCard.tsx'
import { FLAT, MAX_TILT_DEG, stepTilt, tiltFromPoint } from './tilt-model.ts'

/** The size of the small stage a picture draws, in pixels: the pointer's place is measured against it. */
const MINI_WIDTH_PX = 128
const MINI_HEIGHT_PX = 80

/** Where the pointer is in the picture of a card that is tilting: toward the upper right. */
const TILTING_POINTER = { x: 100, y: 20 }

/** Where the pointer is in the picture of a card at its limit: in a corner. */
const CORNER_POINTER = { x: 128, y: 0 }

/** The pose of the keyboard picture: two presses of the right arrow. */
const TWO_RIGHT_STEPS = stepTilt(stepTilt(FLAT, 'ArrowRight'), 'ArrowRight')

/** The pose a pointer at {@link TILTING_POINTER} gives. */
const TILTING_POSE = tiltFromPoint(
  TILTING_POINTER.x,
  TILTING_POINTER.y,
  MINI_WIDTH_PX,
  MINI_HEIGHT_PX,
)

/** The pose a pointer at {@link CORNER_POINTER} gives: the limit on both axes. */
const MAX_POSE = tiltFromPoint(
  CORNER_POINTER.x,
  CORNER_POINTER.y,
  MINI_WIDTH_PX,
  MINI_HEIGHT_PX,
)

/**
 * The Face right button held in one look: the box, the arrow and the words of the live button of {@link TiltControls}
 * (the arrow the page draws, not a chevron), with the look held on by plain classes instead of by the pointer or the
 * keyboard. It is a picture, so it takes no focus.
 *
 * The key draws it for the limit, hover, focus and press.
 *
 * @param props - The look the button is held in.
 * @returns The picture of the button.
 *
 * @example
 * ```tsx
 * <FaceRight look="hover" />
 * ```
 */
function FaceRight({
  look,
}: {
  /** The look the button is held in: a key of {@link PINNED_CONTROL_CLASS}. */
  readonly look: keyof typeof PINNED_CONTROL_CLASS
}): ReactElement {
  return (
    <span
      className={`${TILT_FACE_CLASS} ${PINNED_CONTROL_CLASS[look]}`}
      data-face={look}
    >
      <ArrowIcon className="size-4" direction="right" />
      Face right
    </span>
  )
}

/**
 * The states of the 3D tilt specimen, named. The card above shows each of them as it happens; here each is held still beside
 * its name, with the angles written under it.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'Nothing is on the card. It lies flat, and the glare sits in the middle.',
    sample: <MiniCard id="rest" tilt={FLAT} />,
  },
  {
    id: 'tilting',
    name: 'Tilting',
    description:
      'A pointer is over the card, or a finger is dragging it. The card faces the pointer: the edge nearest it goes away, and the glare slides to it.',
    sample: (
      <MiniCard id="tilting" pointer={TILTING_POINTER} tilt={TILTING_POSE} />
    ),
  },
  {
    id: 'max-tilt',
    name: 'Max tilt',
    description: `The pointer is in a corner. The card stops at ${String(MAX_TILT_DEG)}° on each axis, so that the text stays readable.`,
    sample: <MiniCard id="max-tilt" pointer={CORNER_POINTER} tilt={MAX_POSE} />,
  },
  {
    id: 'keyboard-tilt',
    name: 'Keyboard tilt',
    description:
      'An arrow key, or a Face button, turns the card one step of 4° and it stays turned. Escape or Lay flat puts it back.',
    sample: (
      <MiniCard
        caption="Right arrow twice: rotateY 8.0°"
        id="keyboard-tilt"
        tilt={TWO_RIGHT_STEPS}
      />
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'The reader asked their system for less motion. The card stays flat, and the pose it would take is drawn instead, here and in the two diagrams under the card.',
    sample: (
      <MiniCard
        caption="Not applied: the pose a pointer would give"
        id="reduced-motion"
        tilt={TILTING_POSE}
      />
    ),
  },
  {
    id: 'at-the-limit',
    name: 'At the limit',
    description:
      'The card is turned as far as it goes that way, so the button turns dashed and dim and keeps its place in the tab order.',
    sample: <FaceRight look="disabled" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button: its border and its surface get lighter. A touch screen has no hover.',
    sample: <FaceRight look="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on the card or on a button: a white outline stands off its edge.',
    sample: <FaceRight look="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: it turns darker and its border brighter.',
    sample: <FaceRight look="press" />,
  },
]

/**
 * The key of the 3D tilt's states: a list with a held picture of each state beside its name and a sentence. The card above
 * it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a move of the pointer re-renders the page on its own and
 * leaves the key alone. The specimen draws it under the buttons.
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
      intro="Every state of the card, held still and named. Move over the card above, drag it, or press its arrow keys to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
