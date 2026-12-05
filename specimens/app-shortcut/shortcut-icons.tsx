import type { ReactElement } from 'react'

import type { ShortcutIconName } from './home-screen-model.ts'

/** The stroke path of each picture, drawn on a 24 by 24 grid. */
const ICON_PATHS: Readonly<Record<ShortcutIconName, string>> = {
  plus: 'M12 5v14M5 12h14',
  list: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  scan: 'M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3M4 12h16',
  clock: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 8v4l3 2',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16ZM10 21h4',
  chat: 'M5 6h14v10H10l-4 4v-4H5z',
  pin: 'M12 21s6-5.5 6-10a6 6 0 1 0-12 0c0 4.5 6 10 6 10ZM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
}

/** What {@link ShortcutIcon} draws. */
interface ShortcutIconProps {
  /** Which picture to draw. */
  readonly name: ShortcutIconName
}

/**
 * A small picture drawn for this site, one for each kind of shortcut of the quick-action menu. It leads the shortcut and
 * is hidden from assistive technology, because the shortcut's title says what the picture shows.
 *
 * The menu's shortcuts and the samples of the state key draw it.
 *
 * @param props - Which picture.
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <ShortcutIcon name="plus" />
 * ```
 */
export function ShortcutIcon({ name }: ShortcutIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-4 shrink-0"
      fill="none"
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
