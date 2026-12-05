import type { ReactElement } from 'react'

import { DESTINATIONS } from './app-content.ts'
import type { DestinationId } from './app-content.ts'
import { DESTINATION_CLASS, MENU_LIST_CLASS } from './class-names.ts'

/** What {@link MenuList} draws. */
interface MenuListProps {
  /** The destination whose page is on screen, which the list marks as the current page. */
  readonly current: DestinationId
  /** What a press on a destination does. */
  readonly onSelect: (destination: DestinationId) => void
}

/**
 * The menu of the made-up app: one button for each destination, the current one marked for a screen reader and by
 * sight. It is the same list in the off canvas panel of the narrow layout and in the sidebar of the wide one.
 *
 * Both layouts render it.
 *
 * @param props - The current destination and what a press does.
 * @returns The navigation landmark with its list.
 *
 * @example
 * ```tsx
 * <MenuList current="beds" onSelect={setCurrent} />
 * ```
 */
export function MenuList({ current, onSelect }: MenuListProps): ReactElement {
  return (
    <nav aria-label="Orchard Log">
      <ul className={MENU_LIST_CLASS}>
        {DESTINATIONS.map((destination) => (
          <li key={destination.id}>
            <button
              aria-current={destination.id === current ? 'page' : undefined}
              className={DESTINATION_CLASS}
              onClick={() => {
                onSelect(destination.id)
              }}
              type="button"
            >
              {destination.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
