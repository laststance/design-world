import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { CascaderField } from './CascaderField.tsx'

/**
 * Cascader, Phone: the same field and the same places as the columns layout, for a narrow screen. The panel shows one
 * list at a time: a press on an option with a next level replaces the list with that level, under its name and a Back
 * button that returns to the list before. The chosen end point fills the field with the whole path, as it does beside
 * the columns.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `cascader--phone`. The state a
 * specimen starts in makes no difference to a field, so it takes no props.
 *
 * @returns The page with the field and its key of states.
 *
 * @example
 * ```tsx
 * <Phone />
 * ```
 */
export default function Phone(): ReactElement {
  return (
    <AppScreen>
      <CascaderField
        layout="drill"
        lead="Press the field, then pick a level at a time. Back returns to the list before; the arrow keys, Enter and Escape work as in the columns."
        title="Delivery area, one list at a time"
      />
    </AppScreen>
  )
}
