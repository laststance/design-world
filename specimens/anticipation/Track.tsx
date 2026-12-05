import type { ReactElement, ReactNode, Ref } from 'react'

import {
  ARROW_CLASS,
  FINISH_LINE_CLASS,
  ICON_CLASS,
  TRACK_CLASS,
} from './class-names.ts'

/** What {@link Track} draws. */
interface TrackProps {
  /** What stands on the track: an icon, and for a held pose its ghost and its mark. */
  readonly children: ReactNode
}

/**
 * A track the icon travels along: a rounded box 64 px high with a line at its end. It is a size container, so that the
 * end of the icon's run is written in the track's own width and no width is measured in script. It is a picture, so it
 * is hidden from assistive technology: the status line says what a press did.
 *
 * The two live moves and the three held poses of the specimen stand on one.
 *
 * @param props - What stands on the track.
 * @returns The track.
 *
 * @example
 * ```tsx
 * <Track><Icon placeClass="" /></Track>
 * ```
 */
export function Track({ children }: TrackProps): ReactElement {
  return (
    <div aria-hidden="true" className={TRACK_CLASS}>
      {children}
      <span className={FINISH_LINE_CLASS} />
    </div>
  )
}

/** What {@link Icon} draws. */
interface IconProps {
  /** The classes that put the icon in its place on the track. */
  readonly placeClass: string
  /** The ref of a live icon, which the move is run on; none for a held pose. */
  readonly iconRef?: Ref<HTMLSpanElement>
  /** The name the icon carries as `data-icon`, which the page's tests find it by. */
  readonly name?: string
  /** Where a live icon rests when no animation runs on it, as the page says it. */
  readonly place?: string
}

/**
 * The icon that travels: a blue square of 40 px with an arrow that points the way it goes. An icon carries its name, and a
 * live one its resting place, as attributes, so that the page and its tests can say which it is and where it is.
 *
 * The two live moves and the three held poses draw one each.
 *
 * @param props - The classes of its place, and for a live icon its ref, its name and its resting place.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <Icon iconRef={ref} name="with-wind-up" place="start" placeClass="" />
 * ```
 */
export function Icon({
  placeClass,
  iconRef,
  name,
  place,
}: IconProps): ReactElement {
  return (
    <span
      className={`${ICON_CLASS} ${placeClass}`}
      data-at={place}
      data-icon={name}
      ref={iconRef}
    >
      <span className={ARROW_CLASS} />
    </span>
  )
}
