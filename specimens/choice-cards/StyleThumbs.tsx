import type { ReactElement } from 'react'

import {
  PHONE_THUMB_CLASS,
  SHAPE_CLASS,
  WIDE_THUMB_CLASS,
} from './style-class-names.ts'
import type { StyleColours } from './style-model.ts'

/** What the thumbnails draw. */
interface ThumbProps {
  /** The style's colours. */
  readonly colours: StyleColours
}

/**
 * Draws the page of the sample content in a style: a header with an accent dot, a headline and a line under it, an
 * accent button, and a soft block with a round accent mark. The same content is drawn for every style, so a reader
 * compares looks, not names. Every shape has a box of whole pixels in a frame of 128 by 80, and the drawing carries no
 * words. It is decoration, hidden from assistive technology, because the card's name carries the meaning.
 *
 * The cards of the picker, the preview behind the dialog and the key draw it.
 *
 * @param props - The style's colours.
 * @returns The drawing.
 *
 * @example
 * ```tsx
 * <WideThumb colours={styleOf('harbour-day').colours} />
 * ```
 */
export function WideThumb({ colours }: ThumbProps): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={WIDE_THUMB_CLASS}
      style={{ backgroundColor: colours.ground, borderColor: colours.line }}
    >
      <span
        className={`${SHAPE_CLASS} top-1.5 left-2 size-2 rounded-full`}
        style={{ backgroundColor: colours.accent }}
      />
      <span
        className={`${SHAPE_CLASS} top-2 left-8 h-1 w-14`}
        style={{ backgroundColor: colours.quiet }}
      />
      <span
        className={`${SHAPE_CLASS} top-6 left-2 h-2 w-16 rounded-sm`}
        style={{ backgroundColor: colours.ink }}
      />
      <span
        className={`${SHAPE_CLASS} top-10 left-2 h-1 w-12`}
        style={{ backgroundColor: colours.quiet }}
      />
      <span
        className={`${SHAPE_CLASS} top-14 left-2 h-3 w-10 rounded-full`}
        style={{ backgroundColor: colours.accent }}
      />
      <span
        className={`${SHAPE_CLASS} top-5 right-2 h-12 w-12 rounded-[2px]`}
        style={{ backgroundColor: colours.soft }}
      >
        <span
          className={`${SHAPE_CLASS} top-3 left-3 size-5 rounded-full`}
          style={{ backgroundColor: colours.accent }}
        />
      </span>
    </span>
  )
}

/**
 * Draws the phone screen of the same sample content: a header strip, a headline, and two soft rows with accent marks,
 * in a frame of 45 by 80 with boxes of whole pixels. It is decoration, hidden from assistive technology.
 *
 * The cards of the picker, the preview behind the dialog and the key draw it.
 *
 * @param props - The style's colours.
 * @returns The drawing.
 *
 * @example
 * ```tsx
 * <PhoneThumb colours={styleOf('harbour-day').colours} />
 * ```
 */
export function PhoneThumb({ colours }: ThumbProps): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={PHONE_THUMB_CLASS}
      style={{ backgroundColor: colours.ground, borderColor: colours.line }}
    >
      <span
        className={`${SHAPE_CLASS} top-1.5 left-1.5 h-1 w-6`}
        style={{ backgroundColor: colours.quiet }}
      />
      <span
        className={`${SHAPE_CLASS} top-5 left-1.5 h-2 w-8 rounded-sm`}
        style={{ backgroundColor: colours.ink }}
      />
      <span
        className={`${SHAPE_CLASS} top-10 left-1.5 h-4 w-8 rounded-[2px]`}
        style={{ backgroundColor: colours.soft }}
      >
        <span
          className={`${SHAPE_CLASS} top-1 left-1 size-2 rounded-full`}
          style={{ backgroundColor: colours.accent }}
        />
      </span>
      <span
        className={`${SHAPE_CLASS} top-15 left-1.5 h-4 w-8 rounded-[2px]`}
        style={{ backgroundColor: colours.soft }}
      >
        <span
          className={`${SHAPE_CLASS} top-1 left-1 size-2 rounded-full`}
          style={{ backgroundColor: colours.accent }}
        />
      </span>
    </span>
  )
}
