import type { ReactElement } from 'react'

import {
  MINI_CAPTION_CLASS,
  MINI_CARD_CLASS,
  MINI_POINTER_CLASS,
  MINI_STAGE_CLASS,
} from './class-names.ts'
import { cardTransform, describeAngle } from './tilt-model.ts'
import type { Tilt } from './tilt-model.ts'

/** What {@link MiniCard} draws. */
interface MiniCardProps {
  /** The id the picture carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The pose the card is held in. */
  readonly tilt: Tilt
  /** Where the pointer is, in pixels of the picture, when the picture shows one. */
  readonly pointer?: { readonly x: number; readonly y: number }
  /** The words under the picture; the pose's angles by default. */
  readonly caption?: string
}

/** How far the viewer is from a small card, in pixels: the card is a fifth the size, so the eye is nearer too. */
const MINI_PERSPECTIVE_PX = 260

/**
 * A small card held in one pose, with its angles written under it: the picture that teaches what a tilt looks like without
 * any motion. The state key draws one for each state, and the specimen draws one as the example pose when less motion is
 * asked for and the real card stays flat.
 *
 * It is a drawing, so it holds nothing that takes focus; the words under it say what it shows.
 *
 * @param props - The picture's id, the pose, the pointer's place and the caption.
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <MiniCard id="max" tilt={{ rotateX: 12, rotateY: 12 }} />
 * ```
 */
export function MiniCard({
  id,
  tilt,
  pointer,
  caption,
}: MiniCardProps): ReactElement {
  return (
    <span className="block" data-sample={id}>
      <span
        className={MINI_STAGE_CLASS}
        style={{ perspective: `${String(MINI_PERSPECTIVE_PX)}px` }}
      >
        <span
          className={MINI_CARD_CLASS}
          style={{ transform: cardTransform(tilt) }}
        />
        {/* The pointer is drawn only where the picture is of a pointer turning the card */}
        {pointer === undefined ? null : (
          <span
            className={MINI_POINTER_CLASS}
            style={{ left: pointer.x - 5, top: pointer.y - 5 }}
          />
        )}
      </span>
      <span className={MINI_CAPTION_CLASS}>
        {caption ??
          `rotateX ${describeAngle(tilt.rotateX)}, rotateY ${describeAngle(tilt.rotateY)}`}
      </span>
    </span>
  )
}
