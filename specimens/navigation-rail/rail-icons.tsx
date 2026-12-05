import type { ReactElement } from 'react'

import type { DestinationId } from './rail-model.ts'

/** The name of one icon of the rail: a destination's, or one of the rail's two top controls. */
type RailIconName = DestinationId | 'menu' | 'compose'

/** The stroke paths of each icon, on a 24 by 24 grid. */
const ICON_PATHS: Readonly<Record<RailIconName, string>> = {
  inbox: 'M4 6h16v12H4zM4 7l8 6 8-6',
  calendar: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  files: 'M4 6h6l2 2h8v11H4z',
  people:
    'M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c0-3 3-5 6-5s6 2 6 5M16 5.5a3 3 0 010 5.5M18 15c2 .8 3 2.2 3 4',
  reports: 'M5 20V10M12 20V4M19 20v-7',
  menu: 'M4 7h16M4 12h16M4 17h16',
  compose: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
}

/** What {@link RailIcon} draws. */
interface RailIconProps {
  /** The icon's name. */
  readonly name: RailIconName
  /** The classes of the `<svg>`: its size, mostly. */
  readonly className?: string
}

/**
 * An icon of the rail, drawn for this site as a line of strokes. It is hidden from assistive technology, because the
 * item's own label says what the icon means.
 *
 * The rail's items, its menu button, its compose button and the samples of the state key draw it.
 *
 * @param props - The icon's name and the classes of the drawing.
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <RailIcon className="size-6" name="inbox" />
 * ```
 */
export function RailIcon({
  name,
  className = 'size-6',
}: RailIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  )
}
