import { useId } from 'react'
import type { ReactElement } from 'react'

import {
  CAPTION_CLASS,
  FIGURE_CLASS,
  FIGURE_PICTURE_CLASS,
} from './class-names.ts'
import type { Rect, Size, View } from './crop-geometry.ts'
import { CropPicture } from './CropPicture.tsx'

/** What {@link CropFigure} draws. */
interface CropFigureProps {
  /** The figure's heading, which names what it shows: Preview or Result. */
  readonly title: string
  /** The crop box that the figure shows the inside of, in the frame's units. */
  readonly box: Rect
  /** The picture's place under the box. */
  readonly view: View
  /** The frame the box stands in. */
  readonly frame: Size
  /** The sentence under the picture: how big the result is. */
  readonly caption: string
  /** The attribute that the end-to-end spec finds the figure by. */
  readonly figureId: 'preview' | 'result'
}

/**
 * A picture of what the crop keeps: the box's inside, drawn as large as the figure's fixed frame allows (a wide crop
 * fills its width, a tall one its height), with its size said under it. The preview shows the crop as it is now and the
 * result shows the crop Apply kept.
 *
 * The frame has one height whatever the crop's shape, so that a box dragged to a tall shape does not push the controls
 * below it away from a pointer. The picture is clipped to the box, so the bars that stand beside a crop that does not fit
 * the frame show none of what the crop leaves out. It is a view of the same picture, so it moves as the box does; it
 * holds nothing that takes focus.
 *
 * @param props - The title, the box, the picture's place, the frame, the caption and the figure's id.
 * @returns The figure.
 *
 * @example
 * ```tsx
 * <CropFigure box={box} caption="900 by 600 px" figureId="preview" frame={frame} title="Preview" view={view} />
 * ```
 */
export function CropFigure({
  title,
  box,
  view,
  frame,
  caption,
  figureId,
}: CropFigureProps): ReactElement {
  const clipId = useId()
  return (
    <figure className={FIGURE_CLASS} data-figure={figureId}>
      <figcaption className="text-sm font-semibold text-neutral-50">
        {title}
      </figcaption>
      <svg
        aria-hidden="true"
        className={FIGURE_PICTURE_CLASS}
        data-figure-picture=""
        viewBox={`${String(box.x)} ${String(box.y)} ${String(box.width)} ${String(box.height)}`}
      >
        <clipPath id={clipId}>
          <rect height={box.height} width={box.width} x={box.x} y={box.y} />
        </clipPath>
        <g clipPath={`url(#${clipId})`}>
          <CropPicture frame={frame} view={view} />
        </g>
      </svg>
      <p className={CAPTION_CLASS} data-figure-caption="">
        {caption}
      </p>
    </figure>
  )
}
